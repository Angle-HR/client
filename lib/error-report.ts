import type { ErrorEvent, StackFrame } from '@sentry/browser'

/**
 * What an error report may contain. Addresses hold private links (offers, invites) and messages
 * can quote what someone typed, so a report is built from a list of allowed parts and everything
 * else is dropped: no user, cookies, page address, clicks or request data.
 */

/** Every fixed word in the app's addresses. Any other part, such as an id or token, becomes `:id`. */
const ROUTE_WORDS = new Set([
  '2fa',
  'account',
  'applications',
  'application',
  'apply',
  'candidates',
  'company',
  'compliance',
  'contract',
  'contract-preview',
  'dashboard',
  'docs',
  'forgot-password',
  'help',
  'hiring',
  'invite',
  'j',
  'job-preview',
  'jobs',
  'join',
  'landing',
  'login',
  'new',
  'offers',
  'onboarding',
  'password',
  'permissions',
  'privacy-policy',
  'publish',
  'reset-password',
  'settings',
  'setup',
  'signup',
  'success',
  'survey',
  'terms',
  'verification',
  'verify',
  'workspace',
])

/** `/offers/abc123` becomes `/offers/:id`. */
function routeOf(pathname: string): string {
  // What follows one of these is always somebody's: a company can be called "help".
  let afterOwner = false
  const parts = pathname.split('/').map((part) => {
    if (part === '') return part
    const keep = ROUTE_WORDS.has(part) && !afterOwner
    afterOwner = !afterOwner && ['offers', 'j', 'company'].includes(part)
    return keep ? part : ':id'
  })
  return parts.join('/')
}

const MAX_MESSAGE = 200

/** Takes out addresses, emails, quoted text, long numbers and anything that looks like an id. */
function cleanMessage(message: string): string {
  return message
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, '[email]')
    .replace(/"[^"]*"|“[^”]*”|`[^`]*`/g, '[text]')
    .replace(/(^|[\s(])\/[^\s)]+/g, '$1[path]')
    .replace(/\+?\d[\d\s().-]{5,}\d/g, '[number]')
    .replace(/\b(?=[\w-]*\d)[\w-]{12,}/g, '[id]')
    .slice(0, MAX_MESSAGE)
}

/** Our own script files keep their name; a page's address, which inline code reports, does not. */
function cleanFile(filename: string | undefined): string | undefined {
  if (!filename) return undefined
  const file = /\/_next\/static\/[\w./~-]+/.exec(filename)?.[0]
  return file ? `app://${file}` : '[page]'
}

const cleanFrame = (frame: StackFrame): StackFrame => ({
  filename: cleanFile(frame.filename),
  function: frame.function,
  lineno: frame.lineno,
  colno: frame.colno,
  in_app: frame.in_app,
})

/** The report as it leaves the browser. */
function cleanReport(event: ErrorEvent, pathname: string): ErrorEvent {
  const route = routeOf(pathname)
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    environment: event.environment,
    release: event.release,
    transaction: route,
    tags: { route },
    exception: {
      values: event.exception?.values?.map((value) => ({
        type: value.type,
        value: cleanMessage(value.value ?? ''),
        stacktrace: { frames: value.stacktrace?.frames?.map(cleanFrame) },
      })),
    },
  }
}

export { cleanMessage, cleanReport, routeOf, ROUTE_WORDS }
