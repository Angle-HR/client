import { vi } from 'vitest'

import { ApiError } from '@/config/api-client'

import type { ClientResponse } from '@/config/api-client'

/** A request as the fake server sees it. */
interface FakeRequest {
  /** Lower case: `get`, `post`… */
  method: string
  /** The path without its query (the API's base URL is unset in tests), or the full address of an absolute one. */
  url: string
  /** The query, read back from the address. */
  params: Record<string, string>
  headers: Headers
  /** As sent: a JSON string, a FormData or a File. */
  body: BodyInit | null | undefined
  credentials: RequestCredentials | undefined
  signal: AbortSignal | null | undefined
}

/** A JSON answer. */
function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

/** A successful answer as the client returns it, for tests that stand in for the client itself. */
function answer<T>(data: T): ClientResponse<T> {
  return { data, status: 200, headers: new Headers() }
}

/** A JSON request body, parsed. */
function sentJson<T = unknown>(request: FakeRequest): T {
  return JSON.parse(String(request.body)) as T
}

/**
 * Answers every `fetch` from `answer` instead of the network, and records each
 * request in the returned list. Undo with `vi.unstubAllGlobals()`.
 */
function fakeFetch(answer: (request: FakeRequest) => Response | Promise<Response>): FakeRequest[] {
  const calls: FakeRequest[] = []
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const address = String(input)
    const parsed = new URL(address, 'http://localhost')
    const request: FakeRequest = {
      method: (init.method ?? 'GET').toLowerCase(),
      url: /^[a-z][a-z\d+\-.]*:/i.test(address)
        ? `${parsed.origin}${parsed.pathname}`
        : parsed.pathname,
      params: Object.fromEntries(parsed.searchParams),
      headers: new Headers(init.headers),
      body: init.body,
      credentials: init.credentials,
      signal: init.signal,
    }
    calls.push(request)
    return answer(request)
  })
  return calls
}

/** The error the client throws for an answer outside 2xx. */
function apiFailure(status: number, data: unknown, headers: Record<string, string> = {}): ApiError {
  return new ApiError(`Request failed with status code ${status}`, {
    method: 'GET',
    url: '/x',
    kind: 'http',
    response: { status, data, headers: new Headers(headers) },
  })
}

export { answer, apiFailure, fakeFetch, json, sentJson }
export type { FakeRequest }
