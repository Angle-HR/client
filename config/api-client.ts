import { getCsrfToken, setCsrfToken } from '@/lib/csrf'
import { ENDPOINTS } from '@/lib/endpoints'
import { confirmSession, sessionEpoch, sessionGone } from '@/lib/session'

import { uploadFetch } from './upload-fetch'

import type { ApiErrorBody, ApiResponse, AuthMeData } from '@/lib/types'

/**
 * The HTTP client: a small layer over `fetch` that does what axios did here.
 *
 * - URLs: a relative path is joined to the base URL; query params are written
 *   as axios wrote them (null and undefined left out, `:`, `$` and `,` kept,
 *   spaces as `+`, arrays as `key[]`), so the server sees the same requests.
 * - Bodies: plain values go as JSON; a FormData, Blob or File as itself, so the
 *   browser sets the type (and a form's boundary). No body, no Content-Type.
 *   Every request asks for JSON or text first, with axios's Accept header.
 * - Answers: 2xx resolves with `{ data, status, headers }`. The body is parsed
 *   as JSON when it is JSON and kept as text otherwise; an empty body is `''`.
 *   Anything else rejects with an `ApiError` carrying the parsed body.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL

type ParamValue = string | number | boolean | Date | null | undefined
type Params = Record<string, ParamValue | ParamValue[]>

interface RequestOptions {
  /** `URLSearchParams` for a key that repeats: an array is written axios's way, `key[]`. */
  params?: Params | URLSearchParams
  headers?: Record<string, string>
  /** `text` keeps the body as the text it is, e.g. a CSV export. */
  responseType?: 'json' | 'text'
  /** Told how much of the body has gone, 0 to 100. */
  onUploadProgress?: (percent: number) => void
  /** Stops the request. */
  signal?: AbortSignal
}

interface SendOptions extends RequestOptions {
  method: string
  url: string
  body?: unknown
  baseURL?: string
  /** Send cookies. The API's session is an HttpOnly cookie, so its requests do. */
  credentials?: boolean
  /** Give up after this many milliseconds. */
  timeout?: number
}

interface ClientResponse<T> {
  data: T
  status: number
  headers: Headers
}

/** A request that failed: the server's answer when there was one, else a network failure or timeout. */
class ApiError extends Error {
  override readonly name = 'ApiError'
  readonly method: string
  /** The path or URL as it was asked for, without the base URL or params. */
  readonly url: string
  readonly response?: { status: number; data: unknown; headers: Headers }
  readonly kind: 'http' | 'network' | 'timeout'

  constructor(
    message: string,
    init: {
      method: string
      url: string
      kind: ApiError['kind']
      response?: ApiError['response']
      cause?: unknown
    },
  ) {
    super(message, { cause: init.cause })
    this.method = init.method
    this.url = init.url
    this.kind = init.kind
    this.response = init.response
  }
}

function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

/**
 * How long the API gets to answer. Its gateway gives up on a request after 30 s
 * (UPSTREAM_TIMEOUT in Angle-HR/server), so past this the connection has most
 * likely stalled.
 */
const API_TIMEOUT_MS = 45_000
/** A slow phone connection, about 256 kbit/s: a file gets this long on top to be sent. */
const SLOWEST_BYTES_PER_MS = 32

function bodySize(body: unknown): number {
  if (body instanceof Blob) return body.size
  if (body instanceof FormData) {
    return [...body.values()].reduce(
      (total, value) => total + (typeof value === 'string' ? 0 : value.size),
      0,
    )
  }
  return 0
}

/** The time to give a request, by how much it has to send. */
function timeoutFor(body: unknown): number {
  return API_TIMEOUT_MS + Math.ceil(bodySize(body) / SLOWEST_BYTES_PER_MS)
}

/** axios's encoding for query strings. */
function encode(value: string): string {
  return encodeURIComponent(value)
    .replace(/%3A/gi, ':')
    .replace(/%24/g, '$')
    .replace(/%2C/gi, ',')
    .replace(/%20/g, '+')
}

function paramText(value: Exclude<ParamValue, null | undefined>): string {
  return value instanceof Date ? value.toISOString() : String(value)
}

function queryString(params: Params | URLSearchParams | undefined): string {
  if (!params) return ''
  if (params instanceof URLSearchParams) return params.toString()
  const pairs: string[] = []
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) continue
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== null && item !== undefined)
          pairs.push(`${encode(`${key}[]`)}=${encode(paramText(item))}`)
      }
    } else {
      pairs.push(`${encode(key)}=${encode(paramText(value))}`)
    }
  }
  return pairs.join('&')
}

const ABSOLUTE_URL = /^([a-z][a-z\d+\-.]*:)?\/\//i

/** The base URL and path joined as axios joined them, with the params added. */
function buildUrl(
  baseURL: string | undefined,
  url: string,
  params?: Params | URLSearchParams,
): string {
  let full =
    baseURL && !ABSOLUTE_URL.test(url)
      ? url
        ? `${baseURL.replace(/\/?\/$/, '')}/${url.replace(/^\/+/, '')}`
        : baseURL
      : url
  const query = queryString(params)
  if (query) {
    const hash = full.indexOf('#')
    if (hash !== -1) full = full.slice(0, hash)
    full += (full.includes('?') ? '&' : '?') + query
  }
  return full
}

function isRawBody(body: unknown): body is BodyInit {
  return (
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  )
}

function parseBody(text: string, responseType: RequestOptions['responseType']): unknown {
  if (responseType === 'text' || text === '') return text
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

/** Aborts when either does. AbortSignal.any does this, but Safari only has it from 17.4. */
function either(first: AbortSignal, second: AbortSignal): AbortSignal {
  const both = new AbortController()
  for (const signal of [first, second]) {
    if (signal.aborted) both.abort(signal.reason)
    else signal.addEventListener('abort', () => both.abort(signal.reason), { once: true })
  }
  return both.signal
}

/** One request, nothing more: no session, token or retry. */
async function sendRequest<T>({
  method,
  url,
  body,
  baseURL,
  params,
  headers: given,
  responseType,
  credentials = false,
  timeout,
  onUploadProgress,
  signal: stop,
}: SendOptions): Promise<ClientResponse<T>> {
  const upper = method.toUpperCase()
  const headers = new Headers(given)
  if (!headers.has('Accept')) headers.set('Accept', 'application/json, text/plain, */*')
  let payload: BodyInit | undefined
  if (body !== undefined && body !== null) {
    if (isRawBody(body)) {
      payload = body
      // The browser writes a form's type itself, with its boundary.
      if (body instanceof FormData) headers.delete('Content-Type')
    } else {
      payload = typeof body === 'string' ? body : JSON.stringify(body)
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    }
  }

  const limit = timeout ? AbortSignal.timeout(timeout) : undefined
  const signal = stop && limit ? either(stop, limit) : (stop ?? limit)
  let response: Response
  let text: string
  try {
    const target = buildUrl(baseURL, url, params)
    const init = {
      method: upper,
      headers,
      body: payload,
      credentials: credentials ? ('include' as const) : ('same-origin' as const),
      signal,
    }
    response = await (onUploadProgress
      ? uploadFetch(target, init, onUploadProgress)
      : fetch(target, init))
    // The timeout covers the whole answer, as axios's did, not only its headers.
    text = await response.text()
  } catch (cause) {
    const timedOut = limit?.aborted === true && !stop?.aborted
    throw new ApiError(timedOut ? `Timed out after ${timeout}ms` : 'Network Error', {
      method: upper,
      url,
      kind: timedOut ? 'timeout' : 'network',
      cause,
    })
  }

  // An error is JSON even where the answer would be a file.
  const data = parseBody(text, response.ok ? responseType : 'json')
  if (!response.ok) {
    throw new ApiError(`Request failed with status code ${response.status}`, {
      method: upper,
      url,
      kind: 'http',
      response: { status: response.status, data, headers: response.headers },
    })
  }
  return { data: data as T, status: response.status, headers: response.headers }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Endpoints that answer 401 because of what was sent — a wrong password, a bad
 * code — rather than because the session is gone. Those are passed straight
 * back to the caller and do not end the session.
 */
const CREDENTIAL_ENDPOINTS = [
  ENDPOINTS.auth.signup(),
  ENDPOINTS.auth.login(),
  ENDPOINTS.auth.loginOtpRequest(),
  ENDPOINTS.auth.loginOtpVerify(),
  ENDPOINTS.auth.loginTotp(),
  ENDPOINTS.auth.totpDisable(),
  ENDPOINTS.auth.logout(),
  ENDPOINTS.auth.verifyEmail(),
  ENDPOINTS.auth.resendVerification(),
  ENDPOINTS.auth.forgotPassword(),
  ENDPOINTS.auth.resetPassword(),
  ENDPOINTS.auth.acceptInvite(),
  ENDPOINTS.auth.invite(''),
]

/** Whether a 401 from this URL means the session is gone. */
function endsSession(url: string | undefined): boolean {
  if (!url) return false
  const path = url.split('?')[0] ?? ''
  return !CREDENTIAL_ENDPOINTS.some((endpoint) =>
    // `invite('')` ends in a slash and stands for every `/auth/invite/{token}`.
    endpoint.endsWith('/') ? path.startsWith(endpoint) : path === endpoint,
  )
}

/** One `/auth/me` in flight at a time, however many writes were refused at once. */
let csrfRefreshInFlight: Promise<unknown> | null = null

/**
 * A request to the Open HR API. It carries the session cookie, and the CSRF
 * token on writes. Every answer that hands out a fresh token (each step that
 * starts or advances a session, and `/auth/me`) has it kept in memory. A write
 * refused for its token is repeated once after `/auth/me` has fetched a new
 * one. A 401 from anything but a credential check means the session is gone
 * (lib/session.ts): a read leaves the page for sign-in, a write keeps it.
 */
async function apiRequest<T>(
  method: string,
  url: string,
  body?: unknown,
  options: RequestOptions = {},
  retried = false,
): Promise<ClientResponse<T>> {
  const epoch = sessionEpoch()
  const safe = SAFE_METHODS.has(method.toUpperCase())
  const headers = { ...options.headers }
  const token = getCsrfToken()
  if (token && !safe) headers['X-CSRF-Token'] = token

  try {
    const response = await sendRequest<T>({
      ...options,
      method,
      url,
      body,
      headers,
      baseURL: API_BASE_URL,
      credentials: true,
      timeout: timeoutFor(body),
    })
    const fresh = (response.data as ApiResponse<{ csrf_token?: unknown }> | undefined)?.data
      ?.csrf_token
    if (typeof fresh === 'string' && fresh && epoch === sessionEpoch()) {
      setCsrfToken(fresh)
      confirmSession()
    }
    return response
  } catch (error) {
    if (!isApiError(error)) throw error
    const status = error.response?.status
    const code = (error.response?.data as Partial<ApiErrorBody> | undefined)?.error?.code

    if (status === 403 && code === 'CSRF_INVALID') {
      if (retried) throw error
      try {
        // Marked as retried, so a refused refresh can't wait on itself.
        csrfRefreshInFlight =
          csrfRefreshInFlight ??
          apiRequest<ApiResponse<AuthMeData>>('GET', ENDPOINTS.auth.me(), undefined, {}, true)
        await csrfRefreshInFlight
      } catch {
        throw error
      } finally {
        csrfRefreshInFlight = null
      }
      return apiRequest<T>(method, url, body, options, true)
    }

    // An answer to a request from before the session ended says nothing about the one after it.
    if (status === 401 && endsSession(url) && epoch === sessionEpoch()) {
      // `retried` on a read is a write refreshing its token (above), so it counts as the write.
      sessionGone(!safe || retried)
    }
    throw error
  }
}

const apiClient = {
  get: <T>(url: string, options?: RequestOptions) => apiRequest<T>('GET', url, undefined, options),
  delete: <T>(url: string, options?: RequestOptions) =>
    apiRequest<T>('DELETE', url, undefined, options),
  post: <T>(url: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>('POST', url, body, options),
  put: <T>(url: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>('PUT', url, body, options),
  patch: <T>(url: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>('PATCH', url, body, options),
}

export {
  API_BASE_URL,
  API_TIMEOUT_MS,
  ApiError,
  apiClient,
  buildUrl,
  endsSession,
  isApiError,
  sendRequest,
  timeoutFor,
}
export type { ClientResponse, Params, RequestOptions }
