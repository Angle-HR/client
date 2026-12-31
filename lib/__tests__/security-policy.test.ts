import { readFileSync } from 'fs'

import { GoogleAnalytics } from '@next/third-parties/google'
import { render } from '@testing-library/react'
import { NextRequest } from 'next/server'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { analyticsScript, hashOf, securityPolicy } from '../security-policy'

const HEADER = 'Content-Security-Policy-Report-Only'

/** The policy as a map of rule to what it allows. */
const rules = (policy: string): Record<string, string[]> =>
  Object.fromEntries(
    policy.split('; ').map((rule) => {
      const [name = '', ...sources] = rule.split(' ')
      return [name, sources]
    }),
  )

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://api.example.test/api/v1')
  vi.stubEnv('NEXT_PUBLIC_ERROR_DSN', 'https://key@errors.example.test/7')
  vi.stubEnv('NEXT_PUBLIC_GA_ID', 'G-TEST')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('what a page may do', () => {
  const app = () => rules(securityPolicy('/dashboard/jobs', { hashes: ["'sha256-abc'"] }))

  it('runs only our own files and the listed scripts', () => {
    expect(app()['script-src']).toEqual(["'self'", "'sha256-abc'"])
    for (const rule of ['frame-src', 'object-src', 'base-uri', 'frame-ancestors'])
      expect(app()[rule]).toEqual(["'none'"])
  })

  it('talks to the API, error reports, address search and file storage, without paths or keys', () => {
    const allowed = app()['connect-src']
    expect(allowed).toEqual(
      expect.arrayContaining([
        "'self'",
        'https://api.example.test',
        'https://errors.example.test',
        'https://places.googleapis.com',
        'https://*.s3.dualstack.eu-west-2.amazonaws.com',
      ]),
    )
    expect(allowed).not.toContain('https:')
  })

  it('adds nothing for a relative API address or a missing key', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '/api/v1')
    vi.stubEnv('NEXT_PUBLIC_ERROR_DSN', '')
    expect(securityPolicy('/login', { hashes: [] })).not.toMatch(/undefined|null|\/api|example/)
  })

  it('lets Google Analytics in on the marketing pages only, and only with an id', () => {
    expect(securityPolicy('/dashboard', { hashes: [] })).not.toContain('google-analytics')
    expect(securityPolicy('/landing', { hashes: [] })).toContain('googletagmanager.com')
    vi.stubEnv('NEXT_PUBLIC_GA_ID', '')
    expect(securityPolicy('/landing', { hashes: [] })).not.toContain('googletagmanager.com')
  })

  it('allows the very script the analytics package adds', () => {
    // The package marks its use on the timeline, which jsdom doesn't have.
    vi.stubGlobal('performance', { ...performance, mark: () => undefined })
    render(createElement(GoogleAnalytics, { gaId: 'G-TEST' }))
    expect(document.getElementById('_next-ga-init')?.innerHTML).toBe(analyticsScript('G-TEST'))
    expect(securityPolicy('/landing', { hashes: [] })).toContain(hashOf(analyticsScript('G-TEST')))
  })

  it('lets the waitlist form and its survey send their answers', () => {
    vi.stubEnv('NEXT_PUBLIC_WAITLIST_API_URL', 'https://waitlist.example.test/api')
    for (const page of ['/landing', '/survey'])
      expect(securityPolicy(page, { hashes: [] })).toContain('https://waitlist.example.test')
    expect(securityPolicy('/survey', { hashes: [] })).not.toContain('googletagmanager.com')
  })
})

describe('the policy on a page', () => {
  const HASHES = { '/login': ["'sha256-login'"], '/_not-found': ["'sha256-missing'"] }

  /** A fresh copy, as it reads the list of hashes once. */
  async function open(path: string, list: object | null = HASHES): Promise<Response> {
    vi.resetModules()
    const fs = { existsSync: () => list !== null, readFileSync: () => JSON.stringify(list) }
    vi.doMock('fs', () => ({ ...fs, default: fs }))
    const { proxy } = await import('@/proxy')
    return proxy(new NextRequest(`https://app.example.test${path}`))
  }
  afterEach(() => vi.doUnmock('fs'))

  const scripts = (response: Response) => rules(response.headers.get(HEADER) ?? '')['script-src']

  it('a ready-made page allows its own scripts by hash, whatever the query', async () => {
    expect(scripts(await open('/login?next=/dashboard'))).toEqual(["'self'", "'sha256-login'"])
  })

  it('a page drawn on request gets a new nonce each time, and Next is told it', async () => {
    const [first, second] = [await open('/offers/token'), await open('/offers/token')]
    const nonce = /'nonce-[A-Za-z0-9+/=]+'/
    expect(first.headers.get(HEADER)).toMatch(nonce)
    expect(first.headers.get(HEADER)).not.toBe(second.headers.get(HEADER))
    expect(first.headers.get(`x-middleware-request-${HEADER.toLowerCase()}`)).toBe(
      first.headers.get(HEADER),
    )
  })

  it('an address that doesn’t exist allows the "not found" page’s scripts', async () => {
    expect(scripts(await open('/nowhere'))).toContain("'sha256-missing'")
  })

  it('still answers when the build has no list', async () => {
    expect(scripts(await open('/login', null))).toHaveLength(2)
  })

  it('is only watched for now: nothing is blocked', async () => {
    expect((await open('/login')).headers.has('Content-Security-Policy')).toBe(false)
  })

  it('leaves the dev server alone', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    expect((await open('/login')).headers.has(HEADER)).toBe(false)
  })
})

it('the build makes the list of hashes the policy needs', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>
  }
  expect(scripts.build).toMatch(/next build && node scripts\/page-script-hashes\.mjs$/)
})
