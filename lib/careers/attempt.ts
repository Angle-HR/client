import type { ApplicationAnswers } from './application'

/**
 * What one candidate's form last sent, kept while they press Submit again.
 *
 * The API answers a repeat of the same request with the first one's success, and
 * tells a repeat by its Idempotency-Key and its contents: the same key with
 * different contents is refused (IDEMPOTENCY_KEY_REUSED). So pressing Submit
 * again on an unchanged form sends the very same request. A changed form is a
 * new one, files included: an application that did arrive has used up its files.
 */
interface ApplicationAttempt {
  last?: { answers: ApplicationAnswers; rest: string; body: unknown; key: string }
}

/** The last request, when the form still says the same. */
function repeatOf(attempt: ApplicationAttempt, answers: ApplicationAnswers, rest: unknown) {
  const { last } = attempt
  // The form replaces its answers object on every change, so the same object is the same answers.
  return last?.answers === answers && last.rest === JSON.stringify(rest) ? last : undefined
}

/** Notes a new request, under its own key. */
function newRequest(
  attempt: ApplicationAttempt,
  answers: ApplicationAnswers,
  rest: unknown,
  body: unknown,
) {
  attempt.last = { answers, rest: JSON.stringify(rest), body, key: crypto.randomUUID() }
  return attempt.last
}

export { newRequest, repeatOf }
export type { ApplicationAttempt }
