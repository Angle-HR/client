import { isApiError } from '@/config/api-client'

import type { ApiErrorBody } from './types'
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'

// Per-endpoint: which form field a given API error `code` belongs on.
// e.g. { CONFLICT: 'email' } routes a 409 email-conflict onto the email input.
type FieldErrorMap<T extends FieldValues> = Partial<Record<string, Path<T>>>

const DEFAULT_FALLBACK_MESSAGE = 'Something went wrong. Please try again.'

/** The API words some messages in lower case ("wrong email or password"); show them as sentences. */
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

function getApiError(error: unknown): ApiErrorBody['error'] | undefined {
  if (!isApiError(error)) return undefined
  const body = error.response?.data as Partial<ApiErrorBody> | undefined
  // Only a real code and message count: a proxy's page or a malformed body
  // (a number for the message, a blank one) would otherwise be shown, or throw.
  const apiError = body?.error
  if (apiError && isText(apiError.code) && isText(apiError.message)) return apiError
  return undefined
}

/** The status the API answered with; undefined when it didn't answer, or the error isn't the API's. */
function apiStatus(error: unknown): number | undefined {
  return isApiError(error) ? error.response?.status : undefined
}

/** Whether the API answered 401: no session, or one that has expired. */
function isUnauthorized(error: unknown): boolean {
  return apiStatus(error) === 401
}

function getApiErrorDetails(error: unknown): Record<string, unknown> | undefined {
  return getApiError(error)?.details
}

interface ApiFieldError {
  path: string
  message: string
}

/**
 * The per-field problems of a validation error. The hiring endpoints name the
 * field `path` and the auth ones `field`; both are read.
 */
function getFieldErrors(error: unknown): ApiFieldError[] {
  const fields = getApiErrorDetails(error)?.fields
  if (!Array.isArray(fields)) return []
  return fields.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return []
    const { path, field, message } = item as Record<string, unknown>
    const name = typeof path === 'string' ? path : field
    return typeof name === 'string' && typeof message === 'string' ? [{ path: name, message }] : []
  })
}

/**
 * Maps an API error onto a form field via react-hook-form's `setError` when the
 * error `code` is known for this form; otherwise returns a message to show as a
 * fallback (e.g. in a Banner). Returns `undefined` when the error was mapped to
 * a field, since no separate fallback message is needed in that case.
 */
function applyApiError<T extends FieldValues>(
  error: unknown,
  setError?: UseFormSetError<T>,
  fieldMap: FieldErrorMap<T> = {},
  fallbackMessage = DEFAULT_FALLBACK_MESSAGE,
): string | undefined {
  const apiError = getApiError(error)
  if (!apiError) return fallbackMessage

  const field = fieldMap[apiError.code]
  if (field && setError) {
    setError(field, { type: 'server', message: apiError.message })
    return undefined
  }

  return capitalize(apiError.message) || fallbackMessage
}

/**
 * Seconds to wait before retrying, from a 429's `details.retry_after_seconds`
 * or its Retry-After header. Undefined when the error is not a rate limit or
 * carries no usable value.
 */
function getRetryAfterSeconds(error: unknown): number | undefined {
  if (!isApiError(error) || error.response?.status !== 429) return undefined
  const fromBody = getApiErrorDetails(error)?.retry_after_seconds
  const header = error.response.headers.get('retry-after')
  const raw = typeof fromBody === 'number' ? fromBody : retryAfterHeader(header)
  return Number.isFinite(raw) && raw > 0 ? Math.ceil(raw) : undefined
}

/** Retry-After is seconds ("120") or an HTTP date ("Wed, 21 Oct 2026 07:28:00 GMT"). */
function retryAfterHeader(header: unknown): number {
  if (typeof header !== 'string' || !header.trim()) return Number.NaN
  if (/^\s*\d+(\.\d+)?\s*$/.test(header)) return Number(header)
  // HTTP dates end in GMT; Date.parse alone would read odd strings ("1") as dates.
  if (!/\bGMT\s*$/.test(header)) return Number.NaN
  return (Date.parse(header) - Date.now()) / 1000
}

/** "45s", "5 min": a wait in seconds as a person would say it. */
function formatWait(seconds: number): string {
  if (seconds < 120) return `${seconds}s`
  return `${Math.ceil(seconds / 60)} min`
}

/**
 * Shown while a new sign-in or verification code can't be requested yet.
 * Screens pass the seconds left on a running countdown, so the number drops
 * each second (Not in Figma).
 */
function codeWaitMessage(seconds: number): string {
  return `Please wait for ${formatWait(seconds)} before requesting another code.`
}

const WRONG_CODE_MESSAGE = 'Incorrect code. Check the email and try again.'

/**
 * A readable message for a failed one-time-code check. The server's wording for
 * a wrong code is terse ("incorrect otp"), so that code gets a friendlier line;
 * a 429 says how long to wait; anything else uses the server's own message.
 */
function verificationCodeError(error: unknown): string {
  const apiError = getApiError(error)
  if (apiError?.code === 'invalid_verification_code') return WRONG_CODE_MESSAGE
  const retryAfter = getRetryAfterSeconds(error)
  if (retryAfter) return `Too many attempts. Try again in ${formatWait(retryAfter)}.`
  return applyApiError(error, undefined, {}, 'Invalid verification code. Please try again.') ?? ''
}

export {
  apiStatus,
  codeWaitMessage,
  formatWait,
  verificationCodeError,
  applyApiError,
  getApiError,
  getApiErrorDetails,
  getFieldErrors,
  getRetryAfterSeconds,
  isUnauthorized,
}
export type { ApiFieldError, FieldErrorMap }
