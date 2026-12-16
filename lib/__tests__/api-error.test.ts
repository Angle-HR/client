// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { ApiError } from '@/config/api-client'

import {
  apiStatus,
  applyApiError,
  codeWaitMessage,
  formatWait,
  getApiError,
  getFieldErrors,
  getRetryAfterSeconds,
  isServerFailure,
  SERVER_ERROR_MESSAGE,
  verificationCodeError,
} from '../api-error'

import { apiFailure } from './fake-fetch'

function failure(details: Record<string, unknown> | undefined): ApiError {
  return apiFailure(400, {
    error: { code: 'VALIDATION_ERROR', message: 'some fields need attention', details },
  })
}

describe('getFieldErrors', () => {
  it('reads the hiring endpoints, which name the field `path`', () => {
    const error = failure({ fields: [{ path: 'answers.q1', message: 'required' }] })
    expect(getFieldErrors(error)).toEqual([{ path: 'answers.q1', message: 'required' }])
  })

  it('reads the auth endpoints, which name the field `field`', () => {
    const error = failure({ fields: [{ field: 'email', message: 'invalid email format' }] })
    expect(getFieldErrors(error)).toEqual([{ path: 'email', message: 'invalid email format' }])
  })

  it('is empty without details or for a malformed list', () => {
    expect(getFieldErrors(failure(undefined))).toEqual([])
    expect(getFieldErrors(failure({ fields: [null, { path: 1 }, 'x'] }))).toEqual([])
    expect(getFieldErrors(new Error('x'))).toEqual([])
  })
})

function rateLimited(details: Record<string, unknown> | undefined, headers = {}): ApiError {
  return apiFailure(
    429,
    { error: { code: 'verification_rate_limited', message: 'rate limited', details } },
    headers,
  )
}

describe('getRetryAfterSeconds', () => {
  it('reads the countdown from the body', () => {
    expect(getRetryAfterSeconds(rateLimited({ retry_after_seconds: 17 }))).toBe(17)
  })

  it('falls back to the Retry-After header', () => {
    expect(getRetryAfterSeconds(rateLimited(undefined, { 'retry-after': '9' }))).toBe(9)
  })

  it('is undefined for other statuses, missing values and errors from elsewhere', () => {
    expect(getRetryAfterSeconds(failure({ retry_after_seconds: 5 }))).toBeUndefined()
    expect(getRetryAfterSeconds(rateLimited(undefined))).toBeUndefined()
    expect(getRetryAfterSeconds(rateLimited({ retry_after_seconds: 0 }))).toBeUndefined()
    expect(getRetryAfterSeconds(new Error('x'))).toBeUndefined()
  })
})

describe('verificationCodeError', () => {
  function withCode(status: number, code: string, message: string, details?: object): ApiError {
    return apiFailure(status, { error: { code, message, details } })
  }

  it('rewrites the terse wrong-code message', () => {
    expect(verificationCodeError(withCode(400, 'invalid_verification_code', 'incorrect otp'))).toBe(
      'Incorrect code. Check the email and try again.',
    )
  })

  it('names the wait on a 429', () => {
    expect(
      verificationCodeError(
        withCode(429, 'RATE_LIMITED', 'slow down', { retry_after_seconds: 12 }),
      ),
    ).toBe('Too many attempts. Try again in 12s.')
  })

  it('falls back to the server message or a generic line', () => {
    expect(verificationCodeError(withCode(400, 'EXPIRED', 'code expired'))).toBe('Code expired')
    expect(verificationCodeError(new Error('x'))).toBe(
      'Invalid verification code. Please try again.',
    )
  })
})

describe('formatWait', () => {
  it('uses seconds for short waits and minutes for long ones', () => {
    expect(formatWait(45)).toBe('45s')
    expect(formatWait(869)).toBe('15 min')
  })
})

describe('codeWaitMessage', () => {
  it('says how long to wait before another code can be requested', () => {
    expect(codeWaitMessage(13)).toBe('Please wait for 13s before requesting another code.')
    expect(codeWaitMessage(300)).toBe('Please wait for 5 min before requesting another code.')
  })
})

describe('apiStatus', () => {
  it("is the API's status, and undefined with no answer or for other errors", () => {
    expect(apiStatus(apiFailure(409, undefined))).toBe(409)
    expect(apiStatus(apiFailure(403, { error: { code: 'X', message: 'y' } }))).toBe(403)
    expect(
      apiStatus(new ApiError('Network Error', { method: 'GET', url: '/x', kind: 'network' })),
    ).toBeUndefined()
    // A plain error that happens to carry a response is not the API's.
    expect(apiStatus(Object.assign(new Error('x'), { response: { status: 404 } }))).toBeUndefined()
    expect(apiStatus(undefined)).toBeUndefined()
  })
})

/** The server's answer when it crashes, as staging sends it. */
const internalError = () =>
  apiFailure(500, {
    error: { code: 'INTERNAL_ERROR', message: 'internal server error' },
    meta: { request_id: 'cc7bbdc0cbb8241a29b50b11' },
  })

describe('server failures', () => {
  it("show a friendly message instead of the server's own", () => {
    expect(applyApiError(internalError())).toBe(
      'Something went wrong on our side. Please try again in a few minutes.',
    )
  })

  it('never use a fallback that blames the person', () => {
    expect(applyApiError(internalError(), undefined, {}, 'Incorrect email or password')).toBe(
      SERVER_ERROR_MESSAGE,
    )
  })

  it('cover a 5xx with no body, as a proxy sends', () => {
    expect(applyApiError(apiFailure(503, '<html>Service Unavailable</html>'))).toBe(
      SERVER_ERROR_MESSAGE,
    )
  })

  it('hide the body, so screens reading the message use their own wording', () => {
    expect(getApiError(internalError())).toBeUndefined()
    expect(isServerFailure(internalError())).toBe(true)
  })

  it("leave refusals alone: a 4xx still shows the server's message", () => {
    const refused = apiFailure(409, {
      error: { code: 'CONFLICT', message: 'email already in use' },
    })
    expect(isServerFailure(refused)).toBe(false)
    expect(getApiError(refused)?.code).toBe('CONFLICT')
    expect(applyApiError(refused)).toBe('Email already in use')
  })

  it('are not errors that never reached the server', () => {
    expect(isServerFailure(new Error('offline'))).toBe(false)
    expect(applyApiError(new Error('offline'))).toBe('Something went wrong. Please try again.')
  })
})
