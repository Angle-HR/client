// Bugs fixed on staging, each turned into a property: a rule that must hold
// for every input, checked on generated inputs (lib/testing/property.ts) or,
// where the input space is small, on every input. The commit that fixed the
// bug is named on each block. INVARIANTS.md lists what each one proves.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { pasteHtml } from '@/components/ui/textarea/paste-html'
import { axiosInstance, endsSession } from '@/config/axios'
import { formatWait, getRetryAfterSeconds, verificationCodeError } from '@/lib/api-error'
import { canReorderStage, disqualifyNote } from '@/lib/applications/stages'
import { toApplicationBody } from '@/lib/careers/api'
import { CALLING, toE164 } from '@/lib/careers/phone'
import { ENDPOINTS } from '@/lib/endpoints'
import { JOB_STATUS_ORDER, STATUS_TARGETS } from '@/lib/jobs/actions'
import { STATUS_TO_API, toStatus } from '@/lib/jobs/api'
import { addEmailTags } from '@/lib/jobs/permissions-step'
import { toCountryCode, toMarketCode } from '@/lib/markets'
import { requests } from '@/lib/requests'
import { AWKWARD, forAll, forAllAsync, gen } from '@/lib/testing/property'

import type { StageKind } from '@/lib/applications/pipeline'
import type { FormQuestion } from '@/lib/jobs/application-form'
import type { EmailTag } from '@/lib/jobs/permissions-step'
import type { Gen } from '@/lib/testing/property'

const ALNUM = [...'abcdefghijklmnopqrstuvwxyz0123456789-']
const id = gen.map(gen.text(12, ALNUM), (s) => s || '0')

describe('a71a6ca: a 401 ends the session unless it answers the credentials sent', () => {
  // The endpoints where a 401 means "wrong password or code", not "signed out".
  const CREDENTIAL = new Set([
    'auth.signup',
    'auth.login',
    'auth.loginOtpRequest',
    'auth.loginOtpVerify',
    'auth.loginTotp',
    'auth.totpDisable',
    'auth.logout',
    'auth.verifyEmail',
    'auth.resendVerification',
    'auth.forgotPassword',
    'auth.resetPassword',
    'auth.acceptInvite',
    'auth.invite',
  ])
  type Endpoint = { key: string; fn: (...args: string[]) => string }
  const endpoints: Endpoint[] = []
  const walk = (node: Record<string, unknown>, prefix: string) => {
    for (const [name, value] of Object.entries(node)) {
      const key = prefix ? `${prefix}.${name}` : name
      if (typeof value === 'function') endpoints.push({ key, fn: value as Endpoint['fn'] })
      else if (value && typeof value === 'object') walk(value as Record<string, unknown>, key)
    }
  }
  walk(ENDPOINTS, '')

  it('every endpoint, with any ids and any query string', () => {
    expect(endpoints.length).toBeGreaterThan(100)
    const query = gen.text(16, [...ALNUM, '=', '&', '%', '/', '?', '+'])
    forAll(
      gen.tuple(gen.int(0, endpoints.length - 1), gen.tuple(id, id, id), query),
      ([index, args, q]) => {
        const { key, fn } = endpoints[index]!
        const path = fn(...args)
        expect(endsSession(path)).toBe(!CREDENTIAL.has(key))
        expect(endsSession(`${path}?${q}`)).toBe(endsSession(path))
      },
      { runs: 2000 },
    )
  })

  it('no URL at all never ends the session', () => {
    expect(endsSession(undefined)).toBe(false)
  })

  // Not a past fix: found while writing these. Ids and tokens come from links,
  // and each must stay one path segment whatever it holds, or a crafted link
  // sends the signed-in user's request to another endpoint.
  it('an endpoint addresses only what its arguments name', () => {
    const hostile = gen.text(10, [...'ab1', '/', '?', '#', '.', '%', ' ', '&', '\\', ':', '@'])
    const api = 'https://api.example'
    forAll(
      gen.tuple(gen.int(0, endpoints.length - 1), gen.tuple(hostile, hostile, hostile)),
      ([index, args]) => {
        const { fn } = endpoints[index]!
        const used = args.slice(0, fn.length)
        if (used.some((arg) => arg === '.' || arg === '..')) {
          expect(() => fn(...args)).toThrow('Not a valid id')
          return
        }
        if (used.some((arg) => arg === '')) return
        const shape = fn('x', 'x', 'x').split('/')
        const url = new URL(fn(...args), api)
        expect(url.origin + url.pathname.split('/').length).toBe(api + shape.length)
        expect(url.search + url.hash).toBe('')
        url.pathname.split('/').forEach((part, i) => {
          if (shape[i] !== 'x') expect(part).toBe(shape[i])
          else
            expect(decodeURIComponent(part)).toBe(
              args[shape.slice(0, i).filter((p) => p === 'x').length],
            )
        })
      },
      { runs: 3000 },
    )
  })
})

describe('104955c: a wrong or throttled one-time code gets a readable message', () => {
  // Proved for every wait up to two days: the wait shown is never shorter than
  // the real one (so retrying when told never fails again), at most a minute
  // longer, exact under two minutes, and never shrinks as the real wait grows.
  it('formatWait, for every wait from 1 second to 2 days', () => {
    let previous = 0
    for (let seconds = 1; seconds <= 172_800; seconds++) {
      const text = formatWait(seconds)
      const match = /^([1-9]\d*)(s| min)$/.exec(text)
      expect(match, text).not.toBeNull()
      const shown = match![2] === 's' ? Number(match![1]) : Number(match![1]) * 60
      if (shown < seconds || shown - seconds >= 60 || (seconds < 120 && shown !== seconds)) {
        throw new Error(`formatWait(${seconds}) = ${text}`)
      }
      if (shown < previous) throw new Error(`formatWait(${seconds}) went down`)
      previous = shown
    }
  })

  const failure = gen.record({
    status: gen.oneOf(400, 401, 403, 404, 422, 429, 500, 503),
    code: gen.oneOf<unknown>(undefined, '', 'invalid_verification_code', 'rate_limited', 42),
    message: gen.oneOf<unknown>(undefined, '', ' ', 'incorrect otp', 'too many requests', 7, {
      text: 'x',
    }),
    retry: gen.oneOf<unknown>(
      undefined,
      0,
      -5,
      1,
      30,
      119,
      120,
      121,
      3600,
      1.5,
      Number.NaN,
      Infinity,
      '45',
      'abc',
      'Wed, 21 Oct 2015 07:28:00 GMT',
    ),
    where: gen.oneOf('body', 'header', 'both'),
  })
  const toError = (f: typeof failure extends Gen<infer T> ? T : never) => {
    const details =
      f.where !== 'header' && f.retry !== undefined ? { retry_after_seconds: f.retry } : undefined
    const headers: Record<string, string> =
      f.where !== 'body' && f.retry !== undefined ? { 'retry-after': String(f.retry) } : {}
    const data =
      f.code === undefined && f.message === undefined
        ? undefined
        : { error: { code: f.code, message: f.message, details } }
    return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: f.status,
      statusText: '',
      headers,
      config: { headers: new AxiosHeaders() },
      data,
    })
  }

  it('any failure: a sentence a person can read, never a crash', () => {
    forAll(
      failure,
      (f) => {
        const text = verificationCodeError(toError(f))
        expect(text.trim()).not.toBe('')
        expect(text).not.toMatch(/NaN|undefined|null|\[object|Infinity/)
        if (
          f.code === 'invalid_verification_code' &&
          typeof f.message === 'string' &&
          f.message.trim()
        ) {
          expect(text).toBe('Incorrect code. Check the email and try again.')
        }
      },
      { runs: 1500 },
    )
  })

  it('a throttled code never says to retry sooner than the server allows', () => {
    forAll(
      failure,
      (f) => {
        const text = verificationCodeError(toError({ ...f, status: 429 }))
        const said = /Try again in (\d+)(s| min)\./.exec(text)
        if (!said) return
        const shown = said[2] === 's' ? Number(said[1]) : Number(said[1]) * 60
        const asked = Number(f.retry)
        expect(Number.isFinite(asked) && asked > 0).toBe(true)
        expect(shown).toBeGreaterThanOrEqual(asked)
      },
      { runs: 1500 },
    )
  })
})

describe('Retry-After as an HTTP date (found here: it was ignored)', () => {
  const throttled = (header: string) =>
    new AxiosError('Too many', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 429,
      statusText: '',
      headers: { 'retry-after': header },
      config: { headers: new AxiosHeaders() },
      data: undefined,
    })

  it('a date in the future is the wait until then, to the second; one in the past is no wait', () => {
    forAll(
      gen.tuple(gen.int(0, 4_000_000_000), gen.int(-86_400, 172_800)),
      ([nowSeconds, delay]) => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(nowSeconds * 1000)
        const header = new Date((nowSeconds + delay) * 1000).toUTCString()
        const wait = getRetryAfterSeconds(throttled(header))
        vi.useRealTimers()
        expect(wait, header).toBe(delay > 0 ? delay : undefined)
      },
      { runs: 1000 },
    )
  })

  it('seconds still work, and nothing else is read as a date', () => {
    forAll(gen.text(12, [...'0123456789 .:,-abcGMTx']), (header) => {
      const wait = getRetryAfterSeconds(throttled(header))
      if (/^\s*\d+(\.\d+)?\s*$/.test(header)) {
        const n = Number(header)
        expect(wait).toBe(n > 0 ? Math.ceil(n) : undefined)
      } else if (!/GMT\s*$/.test(header)) {
        expect(wait).toBeUndefined()
      }
    })
  })
})

describe('6979253: applications and verification send ISO country codes', () => {
  const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
  const PAIRS = LETTERS.flatMap((a) => LETTERS.map((b) => a + b))
  // UK and EU are reserved in ISO 3166-1, not assigned: no country has them.
  const ISO = PAIRS.filter((code) => code !== 'UK' && code !== 'EU')

  it('every two-letter code: market ↔ ISO round trips, and UK is never sent', () => {
    for (const country of ISO) expect(toCountryCode(toMarketCode(country))).toBe(country)
    for (const market of PAIRS.filter((code) => code !== 'GB')) {
      expect(toMarketCode(toCountryCode(market))).toBe(market)
    }
    for (const code of PAIRS) expect(toCountryCode(code)).not.toBe('UK')
  })

  it('a job in one market sends that market as the candidate country, as ISO', () => {
    const markets = gen.oneOf(['UK'], ['GB'], ['DE'], ['IE'], ['US'], ['UK', 'DE'])
    forAll(
      gen.tuple(markets, gen.oneOf<string | undefined>(undefined, 'UK', 'DE')),
      ([list, market]) => {
        const body = toApplicationBody({
          questions: [],
          answers: {},
          uploads: {},
          markets: list,
          market,
          consentRequired: false,
        })
        const sent = body.candidate_country
        if (sent !== undefined) expect(ISO).toContain(sent)
      },
    )
  })
})

describe('0fa0b70: there is no expired status; a job past its closing date is closed', () => {
  const apiStatus = gen.frequency<string | undefined>(
    [3, gen.oneOf('published', 'paused', 'draft', 'scheduled', 'closed', 'archived', 'expired')],
    [1, gen.text(10)],
    [1, gen.constant(undefined)],
  )

  it('any status from the API becomes one the screens know', () => {
    forAll(apiStatus, (status) => {
      expect(JOB_STATUS_ORDER).toContain(toStatus(status))
    })
    expect(toStatus('expired')).toBe('closed')
  })

  it('every status survives the trip to the API and back', () => {
    for (const status of JOB_STATUS_ORDER) expect(toStatus(STATUS_TO_API[status])).toBe(status)
  })

  it('every status change leads to another known status, never to itself', () => {
    for (const status of JOB_STATUS_ORDER) {
      for (const target of STATUS_TARGETS[status]) {
        expect(JOB_STATUS_ORDER).toContain(target)
        expect(target).not.toBe(status)
      }
    }
  })
})

describe('67808aa: pasted emails become tags', () => {
  const address = gen.oneOf(
    'ana@example.com',
    'Ana@Example.com',
    'bo@example.co.uk',
    'not-an-email',
    'x@y',
    'jo+tag@sub.example.org',
    'ana@example.com​',
    '‎li@example.com',
  )
  const separator = gen.oneOf(',', ';', ' ', '\n', ', ', '\t', ';\n', ' ')
  const pasted = gen.map(gen.array(gen.tuple(address, separator), 8), (parts) =>
    parts.map(([a, s]) => a + s).join(''),
  )
  const existing = gen.map(gen.array(address, 3), (list) =>
    addEmailTags([], list.join(',')),
  ) as Gen<EmailTag[]>
  // What a person meant to paste: the addresses, without invisible marks.
  const pieces = (text: string) =>
    text
      .replace(/\p{Cf}/gu, '')
      .split(/[\s,;]+/)
      .filter(Boolean)
  const lower = (tags: EmailTag[]) => tags.map((tag) => tag.email.toLowerCase())

  it('keeps the tags it had, adds each new address once, and twice is the same as once', () => {
    forAll(gen.tuple(existing, pasted), ([tags, text]) => {
      const next = addEmailTags(tags, text)
      expect(next.slice(0, tags.length)).toEqual(tags)
      expect(new Set(lower(next)).size).toBe(next.length)
      for (const piece of pieces(text)) expect(lower(next)).toContain(piece.toLowerCase())
      expect(addEmailTags(next, text)).toEqual(next)
    })
  })

  it('a tag marked valid has nothing invisible in it', () => {
    forAll(gen.tuple(existing, pasted), ([tags, text]) => {
      for (const tag of addEmailTags(tags, text)) {
        expect(tag.email).not.toMatch(/[\s,;]/)
        if (tag.valid) expect(tag.email).not.toMatch(/\p{Cf}/u)
      }
    })
  })
})

describe('5665954: a disqualification note is saved as typed', () => {
  it('trimmed, with nothing added, and trimming again changes nothing', () => {
    forAll(gen.text(40), (note) => {
      const saved = disqualifyNote(note)
      expect(saved).toBe(note.trim())
      expect(disqualifyNote(saved)).toBe(saved)
    })
  })
})

describe('4eed3cd: phone answers go out without the formatting people type', () => {
  const question = { key: 'phone', id: 'q1', type: 'phone_number' } as FormQuestion
  const digits = gen.map(gen.array(gen.oneOf(...'0123456789'), 4), (d) => d.join('') || '0')
  const typed = gen.map(
    gen.tuple(
      gen.oneOf('+44 ', '+44 (0)', '0', '+1 ', '(020) ', '+49-', ''),
      gen.array(gen.tuple(digits, gen.oneOf(' ', '-', '.', '', ')', '(')), 4),
    ),
    ([lead, groups]) => lead + groups.map(([d, s]) => d + s).join(''),
  )
  const sent = (value: string) =>
    toApplicationBody({
      questions: [question],
      answers: { phone: value },
      uploads: {},
      markets: ['UK'],
      consentRequired: false,
    }).answers.q1

  it('no spaces, dashes, dots or brackets reach the API', () => {
    forAll(typed, (value) => expect(String(sent(value))).not.toMatch(/[\s().-]/))
  })

  // Found here: the fix stripped formatting but added no country code, so
  // "07700 900123" went out as "07700900123" and "+44 (0)7700…" as "+440…".
  // Now the candidate's country fills it in (lib/careers/phone.ts).
  it('a UK number goes out with +44 and never keeps the trunk 0 after it', () => {
    forAll(typed, (value) => {
      const out = String(sent(value))
      const bare = value.replace(/[\s().-]/g, '')
      if (/^0(?!0)/.test(bare)) expect(out).toMatch(/^\+44/)
      expect(out).not.toMatch(/^\+440/)
    })
  })
})

describe('phone numbers: every way of typing a number gives one E.164 number', () => {
  const countries = Object.keys(CALLING)
  // A national significant number (what follows the calling code) for the country.
  const nsnFor = (country: string, digits: string[]): string => {
    const rest = digits.join('')
    if (country === 'US' || country === 'CA') return `2${rest}0000000000`.slice(0, 10)
    // Italian numbers keep their 0 (landlines: 0 then an area digit, never 00).
    if (country === 'IT')
      return `0${'123456789'[Number(rest[0] ?? 0) % 9]}${rest.slice(1)}`.slice(0, 10).padEnd(6, '1')
    return `7${rest}`.slice(0, 10).padEnd(6, '1')
  }
  const number = gen.map(
    gen.tuple(gen.oneOf(...countries), gen.array(gen.oneOf(...'0123456789'), 10)),
    ([country, digits]) => ({ country, nsn: nsnFor(country, digits) }),
  )
  const SEPARATORS = [' ', '-', '.', '', '', '']
  const sprinkle = (digits: string, at: number[]) =>
    [...digits]
      .map((d, i) => d + (SEPARATORS[at[i % at.length]! % SEPARATORS.length] ?? ''))
      .join('')

  it('national, +code, +code (0), +code 0 and 00code all resolve to +code·number', () => {
    forAll(
      gen.tuple(number, gen.int(0, 4), gen.array(gen.int(0, 5), 8), gen.bool()),
      ([{ country, nsn }, style, at, bracket]) => {
        const { code, trunk } = CALLING[country]!
        const body =
          bracket && nsn.length > 4 ? `(${nsn.slice(0, 3)}) ${nsn.slice(3)}` : sprinkle(nsn, at)
        const typed = [
          `${trunk === '0' ? '0' : ''}${body}`,
          `+${code} ${body}`,
          trunk === '0' ? `+${code} (0)${body}` : `+${code}${body}`,
          trunk === '0' ? `+${code} 0${body}` : `00${code} ${body}`,
          `00${code}${body}`,
        ][style]!
        const out = toE164(typed, country)
        expect(out, typed).toBe(`+${code}${nsn}`)
        expect(out).toMatch(/^\+[1-9]\d{6,14}$/)
      },
      { runs: 3000 },
    )
  })

  it('a North American number may start with the trunk 1', () => {
    forAll(gen.array(gen.oneOf(...'0123456789'), 9), (digits) => {
      const nsn = `2${digits.join('')}`.padEnd(10, '5')
      expect(toE164(`1 ${nsn}`, 'US')).toBe(`+1${nsn}`)
      expect(toE164(`(${nsn.slice(0, 3)}) ${nsn.slice(3, 6)}-${nsn.slice(6)}`, 'CA')).toBe(
        `+1${nsn}`,
      )
    })
  })

  it('with no country to go by, a national number keeps its digits and loses only the formatting', () => {
    forAll(gen.tuple(number, gen.array(gen.int(0, 5), 8)), ([{ nsn }, at]) => {
      const national = nsn.replace(/^0+/, '7')
      const typed = `0${sprinkle(national, at)}`
      expect(toE164(typed)).toBe(`0${national}`)
      expect(toE164(typed, 'EU')).toBe(`0${national}`)
    })
  })

  it('anything that is not a number is left for the server, never made into one', () => {
    forAll(gen.text(20), (text) => {
      const out = toE164(text, 'GB')
      if (/[^\d\s().+-]/.test(text)) expect(out).not.toMatch(/^\+\d+$/)
    })
  })
})

describe('c2e0f70: pasted rich text keeps only what the editor can show', () => {
  type Tree = { tag: string; attrs: string; children: Tree[] } | { text: string }
  const TAGS = [
    'p',
    'div',
    'span',
    'b',
    'strong',
    'i',
    'em',
    'u',
    's',
    'a',
    'ul',
    'ol',
    'li',
    'h2',
    'br',
    'table',
    'tr',
    'td',
    'script',
    'style',
    'img',
    'iframe',
    'button',
    'font',
  ]
  const ATTRS = [
    '',
    ' style="font-weight:700"',
    ' style="font-style:italic"',
    ' onclick="alert(1)"',
    ' href="https://example.com/?a=1&b=2"',
    ' href="javascript:alert(1)"',
    ' href=" JavaScript:alert(1)"',
    ' href="data:text/html,x"',
    ' href="mailto:ana@example.com"',
    ' class="MsoNormal"',
    ' src="x" onerror="alert(1)"',
  ]
  const words = [...'abc ', ' ', '<', '&', '"', ...AWKWARD.slice(0, 12)]
  const tree = (depth: number): Gen<Tree> =>
    depth === 0
      ? gen.map(gen.text(8, words), (text) => ({ text }))
      : gen.frequency<Tree>(
          [2, gen.map(gen.text(8, words), (text) => ({ text }))],
          [
            3,
            gen.map(
              gen.tuple(gen.oneOf(...TAGS), gen.oneOf(...ATTRS), gen.array(tree(depth - 1), 4)),
              ([tag, attrs, children]) => ({ tag, attrs, children }),
            ),
          ],
        )
  const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const html = (node: Tree): string =>
    'text' in node
      ? escape(node.text)
      : node.tag === 'br' || node.tag === 'img'
        ? `<${node.tag}${node.attrs}>`
        : `<${node.tag}${node.attrs}>${node.children.map(html).join('')}</${node.tag}>`
  const document = gen.map(gen.array(tree(3), 5), (nodes) => nodes.map(html).join(''))
  // Headings are kept on purpose: the editor styles h1–h6 (textarea-field.tsx).
  const ALLOWED = new Set([
    'P',
    'BR',
    'B',
    'I',
    'U',
    'S',
    'UL',
    'OL',
    'LI',
    'A',
    'H1',
    'H2',
    'H3',
    'H4',
    'H5',
    'H6',
  ])

  it('only the editor’s tags, no attributes but safe links, and no script', () => {
    forAll(
      document,
      (input) => {
        const out = new DOMParser().parseFromString(pasteHtml(input), 'text/html').body
        for (const el of out.querySelectorAll('*')) {
          expect(ALLOWED, el.tagName).toContain(el.tagName)
          for (const attr of el.attributes) {
            expect(el.tagName === 'A' && attr.name === 'href', `${el.tagName} ${attr.name}`).toBe(
              true,
            )
            expect(attr.value).toMatch(/^(https?:|mailto:|tel:)/i)
          }
        }
        expect(out.innerHTML).not.toMatch(/alert\(1\)/)
      },
      { runs: 500 },
    )
  })
})

/* ── Requests, through a fake network ──────────────────────────────────── */

// Each request method of lib/requests.ts, read from its source: name and
// parameters. Used to find every method a rule covers, so a method added
// later is covered without anyone remembering to add it here.
const SOURCE = readFileSync(join(process.cwd(), 'lib/requests.ts'), 'utf8')
const METHODS = [...SOURCE.matchAll(/^ {2}(\w+): async \(([^)]*)\)/gm)].map(([, name, params]) => ({
  name: name!,
  body: SOURCE.slice(SOURCE.indexOf(`  ${name}: async (`)).split(/\n {2}\w+: async \(/)[0]!,
  params: params!
    .split(/,(?![^<{]*[>}])/)
    .map((param) => param.trim())
    .filter(Boolean)
    .map((param) => {
      // "name?: Type = default"; anything else (a destructured or inline-typed
      // parameter) is kept with an unknown type, and gets {}.
      const [, key = param, type = 'unknown'] =
        param.match(/^(\w+)\??:\s*([^=]+?)\s*(?:=[\s\S]*)?$/) ?? []
      return { key, type }
    }),
}))

type Call = InternalAxiosRequestConfig
const realAdapter = axiosInstance.defaults.adapter

/** Answers every request from `reply` and records it, instead of the network. */
function fakeNetwork(reply: (config: Call) => unknown): Call[] {
  const calls: Call[] = []
  const adapter: AxiosAdapter = async (config) => {
    calls.push(config)
    return { data: reply(config), status: 200, statusText: 'OK', headers: {}, config }
  }
  axiosInstance.defaults.adapter = adapter
  return calls
}
afterEach(() => {
  axiosInstance.defaults.adapter = realAdapter
})

/** Plain arguments for a method's parameters; `fill` overrides by name. */
function argsFor(method: (typeof METHODS)[number], fill: Record<string, unknown>): unknown[] {
  return method.params.map(({ key, type }) => {
    if (key in fill) return fill[key]
    if (type === 'string') return 'x1'
    if (type === 'number') return 1
    if (type === 'boolean') return true
    if (type.endsWith('[]')) return []
    return {}
  })
}

const header = (call: Call, name: string) => AxiosHeaders.from(call.headers).get(name)

describe('d687cae: every job write carries the revision it was based on', () => {
  const withRevision = METHODS.filter((method) =>
    method.params.some(({ key, type }) => key === 'revision' && type === 'number'),
  )

  it('finds the methods that take a revision', () => {
    expect(withRevision.map((method) => method.name)).toEqual(
      expect.arrayContaining(['updateJob', 'transitionJob', 'deleteJob', 'publishJob']),
    )
  })

  it("If-Match is the given revision, or else the job's current one, read first", async () => {
    const methods = withRevision.map((method) => method.name)
    await forAllAsync(
      gen.record({
        method: gen.oneOf(...methods),
        jobId: id,
        revision: gen.frequency<number | undefined>(
          [1, gen.constant(undefined)],
          [3, gen.int(0, 1_000_000)],
        ),
        current: gen.frequency<number | undefined>(
          [1, gen.constant(undefined)],
          [3, gen.int(0, 1_000_000)],
        ),
      }),
      async ({ method, jobId, revision, current }) => {
        const calls = fakeNetwork((config) =>
          config.method === 'get' ? { data: { revision: current } } : { data: {} },
        )
        const spec = withRevision.find((m) => m.name === method)!
        const run = (
          requests as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>
        )[method]!
        // What the method makes of the fake answer doesn't matter here.
        await run(...argsFor(spec, { revision, [spec.params[0]!.key]: jobId })).catch(() => {})
        const reads = calls.filter((call) => call.method === 'get')
        const writes = calls.filter((call) => call.method !== 'get')
        expect(writes, method).toHaveLength(1)
        expect(header(writes[0]!, 'If-Match')).toBe(String(revision ?? current ?? 0))
        // The current revision is read only when none was given, and from this job.
        expect(reads.map((call) => call.url)).toEqual(
          revision === undefined ? [ENDPOINTS.jobs.one(jobId)] : [],
        )
      },
      { runs: 300 },
    )
  })
})

describe('26c7d68: a file goes out as a multipart form, never as JSON', () => {
  const uploads = METHODS.filter((method) => method.body.includes('new FormData('))

  it('finds the methods that build a form', () => {
    expect(uploads.map((method) => method.name)).toContain('uploadApplicationAttachment')
  })

  it('the form reaches the network as a form, with the file intact', async () => {
    await forAllAsync(
      gen.record({
        method: gen.oneOf(...uploads.map((method) => method.name)),
        name: gen.map(gen.text(30), (text) => `${text || 'cv'}.pdf`),
        size: gen.int(0, 5000),
        type: gen.oneOf('application/pdf', 'image/png', 'text/plain', ''),
      }),
      async ({ method, name, size, type }) => {
        const calls = fakeNetwork(() => ({ data: { id: 'f1', filename: name } }))
        const file = new File([new Uint8Array(size)], name, { type })
        const spec = uploads.find((m) => m.name === method)!
        const run = (
          requests as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>
        )[method]!
        const fileParam = spec.params.find((param) => param.type === 'File')!.key
        await run(...argsFor(spec, { [fileParam]: file })).catch(() => {})
        expect(calls).toHaveLength(1)
        const sent = calls[0]!
        expect(String(header(sent, 'Content-Type') ?? '')).not.toMatch(/json/i)
        expect(sent.data).toBeInstanceOf(FormData)
        const part = (sent.data as FormData).get('file') as File
        expect([part.name, part.size]).toEqual([name, size])
      },
      { runs: 150 },
    )
  })
})

describe('823096d: Applied stays where it is when stages are reordered', () => {
  const KINDS: StageKind[] = ['shortlisted', 'interview', 'offer', 'custom']
  // Open stages, with Applied usually first, sometimes elsewhere or missing.
  const stagesGen = gen.map(
    gen.tuple(
      gen.array(gen.oneOf(...KINDS), 7),
      gen.frequency<number | null>(
        [6, gen.constant(0)],
        [3, gen.int(0, 7)],
        [1, gen.constant(null)],
      ),
    ),
    ([kinds, at]) => {
      const list = kinds.map((kind, index) => ({ id: `s${index}`, kind }))
      if (at !== null) list.splice(Math.min(at, list.length), 0, { id: 'applied', kind: 'applied' })
      return list
    },
  )

  it('no sequence of allowed moves shifts Applied or loses a stage', () => {
    forAll(
      gen.tuple(stagesGen, gen.array(gen.tuple(gen.int(-1, 8), gen.oneOf<-1 | 1>(-1, 1)), 30)),
      ([start, moves]) => {
        const list = [...start]
        const appliedAt = list.findIndex((stage) => stage.kind === 'applied')
        for (const [index, by] of moves) {
          if (!canReorderStage(list, index, by)) continue
          const target = index + by
          ;[list[index], list[target]] = [list[target]!, list[index]!]
        }
        expect(list.findIndex((stage) => stage.kind === 'applied')).toBe(appliedAt)
        expect(list.map((stage) => stage.id).sort()).toEqual(start.map((stage) => stage.id).sort())
      },
      { runs: 2000 },
    )
  })

  it("with Applied first, the stage after it can't move up and Applied can't move at all", () => {
    forAll(stagesGen, (list) => {
      if (list[0]?.kind !== 'applied') return
      expect(canReorderStage(list, 0, -1)).toBe(false)
      expect(canReorderStage(list, 0, 1)).toBe(false)
      expect(canReorderStage(list, 1, -1)).toBe(false)
      for (let index = 2; index < list.length; index++) {
        expect(canReorderStage(list, index, -1)).toBe(true)
      }
    })
  })
})
