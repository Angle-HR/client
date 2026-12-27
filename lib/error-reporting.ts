import { isOurs } from './error-reporting-noise'

/**
 * Reports errors nobody handled to GlitchTip, our own server. Runs only in builds given
 * NEXT_PUBLIC_ERROR_DSN (staging). The Sentry package is downloaded when the first error
 * happens, so pages that work don't pay for it. What may leave the browser is decided in
 * `error-report.ts`.
 */

const SENT_KEY = 'reportedErrors'
/** No page is worth more reports than this in one visit. */
const MAX_REPORTS = 10

const errorDsn = (): string | undefined => process.env.NEXT_PUBLIC_ERROR_DSN || undefined

const sent = new Set<string>()

/** Whether this error is new in this visit. Kept for the tab, so a reload doesn't start again. */
function isNew(key: string): boolean {
  try {
    const stored: unknown = JSON.parse(window.sessionStorage.getItem(SENT_KEY) ?? '[]')
    if (Array.isArray(stored)) stored.forEach((item) => sent.add(String(item)))
  } catch {
    // Storage is blocked or unreadable: the set still covers this page load.
  }
  if (sent.has(key) || sent.size >= MAX_REPORTS) return false
  sent.add(key)
  try {
    window.sessionStorage.setItem(SENT_KEY, JSON.stringify([...sent]))
  } catch {
    // As above.
  }
  return true
}

/** A short stand-in for the error, so its text is never kept in the browser. */
function keyOf(error: Error): string {
  const text = `${error.name}|${error.message}|${error.stack?.split('\n')[1] ?? ''}`
  let hash = 0
  for (const char of text) hash = (Math.imul(hash, 31) + (char.codePointAt(0) ?? 0)) | 0
  return hash.toString(36)
}

/** Sends an error, once per visit. Never throws: a failed report must not become an error itself. */
async function reportError(error: unknown): Promise<void> {
  const dsn = errorDsn()
  if (!dsn || !(error instanceof Error) || !isOurs(error) || !isNew(keyOf(error))) return
  // The page may be left while the package downloads.
  const pathname = window.location.pathname
  try {
    const { sendError } = await import('./error-sender')
    sendError(error, { dsn, pathname })
  } catch {
    // Offline or blocked: there is nowhere to report that to.
  }
}

/** Listens for errors nothing caught. Errors a page's error screen shows are reported by it. */
function startErrorReporting(): void {
  if (!errorDsn()) return
  window.addEventListener('error', (event) => void reportError(event.error))
  window.addEventListener('unhandledrejection', (event) => void reportError(event.reason))
}

export { reportError, startErrorReporting }
