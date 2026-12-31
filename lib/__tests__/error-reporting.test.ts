import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cleanMessage, routeOf, ROUTE_WORDS } from '../error-report'

const DSN = 'https://publickey@errors.example.test/7'
const OUR_FILE = 'https://app.example.test/_next/static/chunks/abc123.js'

function crash(message: string, stack = `at save (${OUR_FILE}:10:5)`, name = 'TypeError'): Error {
  const error = new Error(message)
  error.name = name
  error.stack = `${name}: ${message}\n    ${stack}`
  return error
}

/** The reports that left the browser. */
let sent: { url: string; body: string }[]
const events = () =>
  sent.map(({ body }) => JSON.parse(body.split('\n')[2] ?? '{}') as Record<string, unknown>)

/** The module keeps what it has sent, so a fresh copy is a fresh page load. */
async function load(): Promise<typeof import('../error-reporting')> {
  vi.resetModules()
  return import('../error-reporting')
}
const settle = () => new Promise((done) => setTimeout(done, 50))

beforeEach(() => {
  sent = []
  sessionStorage.clear()
  vi.stubEnv('NEXT_PUBLIC_ERROR_DSN', DSN)
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: { body: string | Uint8Array }) => {
      const body = typeof init.body === 'string' ? init.body : new TextDecoder().decode(init.body)
      sent.push({ url: String(url), body })
      return Promise.resolve(new Response('{}'))
    }),
  )
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('what an error report contains', () => {
  it('has no private link, email, name, number or typed text', async () => {
    window.history.replaceState(null, '', '/offers/secret-offer-token?email=ada@example.com#frag')
    document.cookie = 'session=secret-cookie'
    const { reportError } = await load()
    await reportError(
      crash(
        'Bad row "Ada Synthetic" ada@example.com +44 7911 123456 at https://app.example.test/invite/secret-invite /offers/secret-offer-token 550e8400-e29b-41d4-a716-446655440000',
        `at save (${OUR_FILE}:10:5)\n    at https://app.example.test/offers/secret-offer-token:3:1`,
      ),
    )
    await settle()
    expect(sent).toHaveLength(1)
    const body = sent[0]!.body
    for (const secret of ['secret', 'Ada', 'ada@', '7911', '550e8400', 'frag', 'app.example.test'])
      expect(body).not.toContain(secret)
  })

  it('has only the allowed parts, enough to find the fault', async () => {
    window.history.replaceState(null, '', '/dashboard/jobs/j-42/applications')
    vi.stubEnv('NEXT_PUBLIC_RELEASE', 'abc1234')
    vi.stubEnv('NEXT_PUBLIC_ERROR_ENVIRONMENT', 'staging')
    const { reportError } = await load()
    await reportError(crash("Cannot read properties of undefined (reading 'title')"))
    await settle()
    expect(sent[0]!.url).toContain('errors.example.test/api/7/envelope/')
    const [event] = events()
    expect(event).toMatchObject({ sdk: { settings: { infer_ip: 'never' } } })
    expect(Object.keys(event!).sort()).toEqual(
      [
        'environment',
        'event_id',
        'exception',
        'level',
        'platform',
        'release',
        // The package's own name and version.
        'sdk',
        'tags',
        'timestamp',
        'transaction',
      ].sort(),
    )
    expect(event).toMatchObject({
      environment: 'staging',
      release: 'abc1234',
      transaction: '/dashboard/jobs/:id/applications',
      exception: {
        values: [
          {
            type: 'TypeError',
            value: "Cannot read properties of undefined (reading 'title')",
            stacktrace: {
              frames: [
                {
                  filename: 'app:///_next/static/chunks/abc123.js',
                  function: 'save',
                  lineno: 10,
                  colno: 5,
                },
              ],
            },
          },
        ],
      },
    })
  })

  it.each([
    ['/offers/verify', '/offers/:id'],
    ['/company/help/jobs/new', '/company/:id/jobs/new'],
    ['/j/abc/apply', '/j/:id/apply'],
    ['/invite/join', '/invite/join'],
    ['/', '/'],
  ])('the address %s is reported as %s', (path, route) => {
    expect(routeOf(path)).toBe(route)
  })

  it('knows every fixed word in the app’s addresses', () => {
    const words = new Set<string>()
    const walk = (folder: string): void => {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name === 'docs' || entry.name.startsWith('__')) continue
        if (!/^[[(_]/.test(entry.name)) words.add(entry.name)
        walk(join(folder, entry.name))
      }
    }
    walk(join(process.cwd(), 'app'))
    expect([...words].filter((word) => !ROUTE_WORDS.has(word))).toEqual([])
  })

  it('says it is from production unless told otherwise', async () => {
    vi.stubEnv('NEXT_PUBLIC_ERROR_ENVIRONMENT', '')
    const { reportError } = await load()
    await reportError(crash('broken'))
    await settle()
    expect(events()[0]).toMatchObject({ environment: 'production' })
  })

  it('a message is cut short', () => {
    expect(cleanMessage('word '.repeat(100))).toHaveLength(200)
  })
})

describe('which errors are sent', () => {
  it('nothing without a DSN: no listener, no report', async () => {
    vi.stubEnv('NEXT_PUBLIC_ERROR_DSN', '')
    const listen = vi.spyOn(window, 'addEventListener')
    const { reportError, startErrorReporting } = await load()
    startErrorReporting()
    await reportError(crash('broken'))
    await settle()
    expect(listen).not.toHaveBeenCalled()
    expect(sent).toHaveLength(0)
    listen.mockRestore()
  })

  it('the same error once per visit, even after a reload', async () => {
    const first = await load()
    await first.reportError(crash('broken'))
    await first.reportError(crash('broken'))
    const reloaded = await load()
    await reloaded.reportError(crash('broken'))
    await reloaded.reportError(crash('another'))
    await settle()
    expect(events()).toHaveLength(2)
    expect(sessionStorage.getItem('reportedErrors')).not.toContain('broken')
  })

  it('at most ten in a visit', async () => {
    const { reportError } = await load()
    for (let i = 0; i < 15; i++) await reportError(crash(`broken ${'x'.repeat(i)}`))
    await settle()
    expect(sent).toHaveLength(10)
  })

  it.each([
    ['a lost connection', crash('Failed to fetch')],
    ['a cancelled request', crash('aborted', undefined, 'AbortError')],
    [
      'a browser extension',
      crash('x', `at a (chrome-extension://abc/i.js:1:1)\n at b (${OUR_FILE}:1:1)`),
    ],
    ['a script that isn’t ours', crash('x', 'at a (https://other.example.test/i.js:1:1)')],
    ['a resize notice', crash('ResizeObserver loop completed with undelivered notifications.')],
    ['a new version going live', crash('Failed to load chunk /_next/static/chunks/a.js')],
    ['a request the server refused', crash('Request failed', undefined, 'ApiError')],
    ['something that isn’t an error', 'just text'],
  ])('not %s', async (_name, error) => {
    const { reportError } = await load()
    await reportError(error)
    await settle()
    expect(sent).toHaveLength(0)
  })

  it('errors and promises nobody handled', async () => {
    const { startErrorReporting } = await load()
    startErrorReporting()
    window.dispatchEvent(new ErrorEvent('error', { error: crash('one') }))
    const rejection = Object.assign(new Event('unhandledrejection'), { reason: crash('two') })
    window.dispatchEvent(rejection)
    await settle()
    await settle()
    expect(events()).toHaveLength(2)
  })

  it('a report that can’t be sent stays quiet', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    )
    const { reportError } = await load()
    await expect(reportError(crash('broken'))).resolves.toBeUndefined()
    await settle()
  })
})

describe('what the security policy blocks', () => {
  function block(blockedURI: string, sourceFile = OUR_FILE, rule = 'connect-src'): void {
    document.dispatchEvent(
      Object.assign(new Event('securitypolicyviolation'), {
        blockedURI,
        sourceFile,
        effectiveDirective: rule,
        lineNumber: 10,
        columnNumber: 5,
      }),
    )
  }
  let listeners: [string, EventListener][] = []
  beforeEach(() => {
    const add = document.addEventListener.bind(document)
    vi.spyOn(document, 'addEventListener').mockImplementation(
      (type: string, listener: unknown, options?: unknown) => {
        listeners.push([type, listener as EventListener])
        add(type, listener as EventListener, options as AddEventListenerOptions)
      },
    )
  })
  afterEach(() => {
    vi.restoreAllMocks()
    for (const [type, listener] of listeners) document.removeEventListener(type, listener)
    listeners = []
  })
  const messages = () =>
    events().map((event) => (event.exception as { values: { value: string }[] }).values[0]!.value)

  it('is reported by rule and site name, without the rest of the address', async () => {
    ;(await load()).startErrorReporting()
    block('https://files.example.test/secret-folder/ada.pdf?signature=secret')
    await settle()
    expect(messages()).toEqual(['connect-src does not allow files.example.test'])
    expect(sent[0]!.body).not.toMatch(/secret|ada/)
  })

  it('names the kind of script when there is no address', async () => {
    ;(await load()).startErrorReporting()
    block('inline', 'https://app.example.test/offers/secret-offer-token', 'script-src-elem')
    await settle()
    expect(messages()).toEqual(['script-src-elem does not allow inline'])
    expect(sent[0]!.body).not.toContain('secret')
  })

  it('leaves out browser extensions', async () => {
    ;(await load()).startErrorReporting()
    block('chrome-extension://abc/i.js')
    block('https://other.example.test', 'moz-extension://abc/i.js')
    await settle()
    expect(sent).toHaveLength(0)
  })

  it('is reported once per kind and three times at most, leaving room for errors', async () => {
    const { reportError, startErrorReporting } = await load()
    startErrorReporting()
    for (let i = 0; i < 5; i++) block('https://same.example.test/x')
    for (const site of ['a', 'b', 'c', 'd']) block(`https://${site}.example.test/`)
    await settle()
    expect(messages()).toHaveLength(3)
    await reportError(crash('broken'))
    await settle()
    expect(messages()).toContain('broken')
  })
})

it('only error-sender loads the Sentry package', () => {
  const found: string[] = []
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.tsx?$/.test(entry.name) && !path.includes('__tests__')) {
        if (
          /from '@sentry|import\('@sentry/.test(
            readFileSync(path, 'utf8').replace(/import type .*/g, ''),
          )
        )
          found.push(path)
      }
    }
  }
  for (const folder of ['app', 'components', 'config', 'lib', 'providers'])
    walk(join(process.cwd(), folder))
  expect(found).toEqual([join(process.cwd(), 'lib/error-sender.ts')])
})

it('a fault while reading an answer is reported, though the page shows it as not loaded', async () => {
  vi.resetModules()
  const { QueryProvider } = await import('@/providers/react-query')
  const { useQuery } = await import('@tanstack/react-query')
  const { createElement } = await import('react')
  const { render } = await import('@testing-library/react')
  function Page(): null {
    useQuery({ queryKey: ['x'], queryFn: () => Promise.reject(crash('Cannot read answer')) })
    return null
  }
  render(createElement(QueryProvider, null, createElement(Page)))
  await settle()
  await settle()
  expect(events()).toHaveLength(1)
})
