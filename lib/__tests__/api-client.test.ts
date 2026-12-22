import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiClient, buildUrl, endsSession, sendRequest } from '@/config/api-client'
import { clearCsrfToken, getCsrfToken, setCsrfToken } from '@/lib/csrf'

import { fakeFetch, json } from './fake-fetch'

beforeEach(() => clearCsrfToken())
afterEach(() => {
  vi.unstubAllGlobals()
  window.sessionStorage.clear()
})

describe('endsSession', () => {
  it('treats a 401 as a lost session for authenticated calls only', () => {
    expect(endsSession('/auth/me')).toBe(true)
    expect(endsSession('/jobs?status=draft')).toBe(true)
    expect(endsSession('/auth/login')).toBe(false)
    expect(endsSession('/auth/login/totp')).toBe(false)
    expect(endsSession('/auth/invite/abc')).toBe(false)
    expect(endsSession(undefined)).toBe(false)
  })
})

describe('addresses, as axios wrote them', () => {
  it('joins the base URL and the path with one slash', () => {
    expect(buildUrl('https://api.test/v1', '/jobs')).toBe('https://api.test/v1/jobs')
    expect(buildUrl('https://api.test/v1/', 'jobs')).toBe('https://api.test/v1/jobs')
    expect(buildUrl('/api/v1', '/jobs/1')).toBe('/api/v1/jobs/1')
    expect(buildUrl(undefined, '/jobs')).toBe('/jobs')
    // An absolute address (a pre-signed upload) ignores the base URL.
    expect(buildUrl('/api/v1', 'https://bucket.test/f?sig=1')).toBe('https://bucket.test/f?sig=1')
  })

  it('writes params with axios encoding, leaving out null and undefined', () => {
    expect(
      buildUrl('/api', '/jobs', {
        q: 'a b:c,d$é&',
        status: 'open,paused',
        limit: 100,
        new: true,
        empty: '',
        skip: undefined,
        none: null,
      }),
    ).toBe('/api/jobs?q=a+b:c,d$%C3%A9%26&status=open,paused&limit=100&new=true&empty=')
    expect(buildUrl('/api', '/x', { ids: ['a', 'b'] })).toBe('/api/x?ids%5B%5D=a&ids%5B%5D=b')
    expect(buildUrl('/api', '/x?y=1', { z: 2 })).toBe('/api/x?y=1&z=2')
    expect(buildUrl('/api', '/x', {})).toBe('/api/x')
  })
})

describe('bodies and answers', () => {
  it('sends values as JSON, and forms and files as themselves', async () => {
    const calls = fakeFetch(() => json({ data: {} }))
    const form = new FormData()
    form.append('file', new File(['cv'], 'cv.pdf'))

    await apiClient.post('/a', { name: 'Ana' })
    await apiClient.post('/b', form)
    await apiClient.get('/c')

    expect(calls[0]!.body).toBe('{"name":"Ana"}')
    expect(calls[0]!.headers.get('Content-Type')).toBe('application/json')
    expect(calls[1]!.body).toBe(form)
    // The browser writes a form's type, with its boundary.
    expect(calls[1]!.headers.get('Content-Type')).toBeNull()
    expect(calls[2]!.body).toBeUndefined()
    expect(calls[2]!.headers.get('Content-Type')).toBeNull()
    expect(calls.map((call) => call.headers.get('Accept'))).toEqual(
      Array(3).fill('application/json, text/plain, */*'),
    )
  })

  it("drops a form's given type, so the browser can write it with the boundary", async () => {
    const calls = fakeFetch(() => json({ data: {} }))
    const form = new FormData()
    await apiClient.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
    expect(calls[0]!.headers.get('Content-Type')).toBeNull()
  })

  it('reads JSON as JSON, other text as text, and an empty answer as an empty string', async () => {
    const answers = [
      json({ data: 1 }),
      new Response('a,b\n1,2'),
      new Response(null, { status: 204 }),
    ]
    fakeFetch(() => answers.shift()!)
    expect((await apiClient.get('/a')).data).toEqual({ data: 1 })
    expect((await apiClient.get('/b')).data).toBe('a,b\n1,2')
    expect((await apiClient.get('/c')).data).toBe('')
  })

  it('keeps an export as text even when it looks like JSON', async () => {
    fakeFetch(() => json([{ id: 1 }]))
    const { data } = await apiClient.get('/jobs/export', { responseType: 'text' })
    expect(data).toBe('[{"id":1}]')
  })

  it('rejects anything outside 2xx with the status, the parsed body and the headers', async () => {
    fakeFetch(() => json({ error: { code: 'X', message: 'no' } }, 429, { 'Retry-After': '30' }))
    const error = await apiClient.get('/jobs').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).response?.status).toBe(429)
    expect((error as ApiError).response?.data).toEqual({ error: { code: 'X', message: 'no' } })
    expect((error as ApiError).response?.headers.get('retry-after')).toBe('30')
  })

  it('rejects a network failure as an ApiError with no answer', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    const error = await apiClient.get('/jobs').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).kind).toBe('network')
    expect((error as ApiError).response).toBeUndefined()
  })

  it('gives up after the timeout', async () => {
    fakeFetch(
      ({ signal }) =>
        new Promise<Response>((_, reject) =>
          signal?.addEventListener('abort', () => reject(signal.reason)),
        ),
    )
    const error = await sendRequest({ method: 'GET', url: '/slow', timeout: 20 }).catch(
      (e: unknown) => e,
    )
    expect((error as ApiError).kind).toBe('timeout')
  })

  it.each([
    ['gives up after the timeout even when it can also be stopped', 20, false, 'timeout'],
    ['says a request that was stopped did not time out', 60_000, true, 'network'],
  ])('%s', async (_, timeout, stopIt, kind) => {
    // An upload, as the composer sends one: with progress, over XMLHttpRequest.
    const abort = vi.fn()
    vi.stubGlobal(
      'XMLHttpRequest',
      class {
        upload = {}
        onabort?: () => void
        open = vi.fn()
        setRequestHeader = vi.fn()
        send = vi.fn()
        abort = () => {
          abort()
          this.onabort?.()
        }
      },
    )
    const stop = new AbortController()
    const sent = sendRequest({
      method: 'POST',
      url: '/file',
      body: new FormData(),
      timeout,
      signal: stop.signal,
      onUploadProgress: vi.fn(),
    }).catch((e: unknown) => e)
    if (stopIt) stop.abort()
    expect(((await sent) as ApiError).kind).toBe(kind)
    expect(abort).toHaveBeenCalledOnce()
  })
})

describe('requests', () => {
  it('send credentials, and the CSRF header on writes only', async () => {
    const calls = fakeFetch(() => json({ data: {} }))
    setCsrfToken('tok')

    await apiClient.get('/jobs')
    await apiClient.post('/jobs', {})
    await apiClient.delete('/jobs/1')

    expect(calls.map((call) => call.credentials)).toEqual(['include', 'include', 'include'])
    expect(calls.map((call) => call.headers.get('X-CSRF-Token'))).toEqual([null, 'tok', 'tok'])
  })

  it('outside the API (a pre-signed upload), send no cookies and no token', async () => {
    const calls = fakeFetch(() => new Response(null, { status: 200 }))
    setCsrfToken('tok')
    await sendRequest({ method: 'PUT', url: 'https://bucket.test/f', body: new File(['x'], 'f') })
    expect(calls[0]!.credentials).toBe('same-origin')
    expect(calls[0]!.headers.get('X-CSRF-Token')).toBeNull()
  })

  it('keep the token a response hands out in memory, not in storage', async () => {
    fakeFetch(() => json({ data: { csrf_token: 'fresh', onboarding: { status: 'completed' } } }))

    await apiClient.post('/auth/login', {})

    expect(getCsrfToken()).toBe('fresh')
    expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toContain('fresh')
  })
})

describe('CSRF_INVALID', () => {
  const csrfError = { error: { code: 'CSRF_INVALID', message: 'bad token' } }

  it('refetches /auth/me once and repeats the write with the new token', async () => {
    const calls = fakeFetch((request) => {
      if (request.url === '/auth/me') return json({ data: { csrf_token: 'new' } })
      if (request.headers.get('X-CSRF-Token') !== 'new') return json(csrfError, 403)
      return json({ data: { ok: true } })
    })
    setCsrfToken('old')

    const res = await apiClient.post('/jobs', {})

    expect(res.data).toEqual({ data: { ok: true } })
    expect(
      calls.map((c) => `${c.method} ${c.url} ${c.headers.get('X-CSRF-Token') ?? '-'}`),
    ).toEqual(['post /jobs old', 'get /auth/me -', 'post /jobs new'])
  })

  it('does not retry a second time', async () => {
    let writes = 0
    fakeFetch((request) => {
      if (request.url === '/auth/me') return json({ data: { csrf_token: 'new' } })
      writes += 1
      return json(csrfError, 403)
    })

    await expect(apiClient.post('/jobs', {})).rejects.toBeInstanceOf(ApiError)
    expect(writes).toBe(2)
  })

  it('asks for one token however many writes were refused at once', async () => {
    const calls = fakeFetch((request) => {
      if (request.url === '/auth/me') return json({ data: { csrf_token: 'new' } })
      if (request.headers.get('X-CSRF-Token') !== 'new') return json(csrfError, 403)
      return json({ data: {} })
    })
    setCsrfToken('old')

    await Promise.all([apiClient.post('/a', {}), apiClient.post('/b', {}), apiClient.put('/c', {})])

    expect(calls.filter((call) => call.url === '/auth/me')).toHaveLength(1)
    expect(calls.filter((call) => call.headers.get('X-CSRF-Token') === 'new')).toHaveLength(3)
  })

  it('gives up, without waiting forever, when the token refresh is refused too', async () => {
    const calls = fakeFetch(() => json(csrfError, 403))
    await expect(apiClient.post('/jobs', {})).rejects.toBeInstanceOf(ApiError)
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'post /jobs',
      'get /auth/me',
    ])
  })
})

describe('an expired session', () => {
  it('drops the token and flow state on a 401, but not on a bad password', async () => {
    fakeFetch(() => json({ error: { code: 'UNAUTHORIZED', message: 'no' } }, 401))
    setCsrfToken('tok')
    window.sessionStorage.setItem('openhr.signup.verification_email', 'a@b.co')

    await expect(apiClient.post('/auth/login', {})).rejects.toBeInstanceOf(ApiError)
    expect(getCsrfToken()).toBe('tok')

    await expect(apiClient.get('/auth/me')).rejects.toBeInstanceOf(ApiError)
    expect(getCsrfToken()).toBeNull()
    expect(window.sessionStorage.getItem('openhr.signup.verification_email')).toBeNull()
  })
})
