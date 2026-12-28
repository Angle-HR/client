import { clearSession } from './auth-session'
import { JOB_PREVIEW_PREFIX, VERIFICATION_WAITING } from './storage-keys'

/**
 * Where a signed-in session ends, whether by signing out or by the API answering
 * that it is gone. What this browser holds for it is dropped here;
 * `SessionWatcher` (providers/session.tsx) goes to sign-in and empties the query
 * cache.
 *
 * - `live`: signed in, or not known to be signed out.
 * - `held`: a save on the dashboard found the session gone. The page stays, with
 *   a banner, so what was typed can be saved after signing in again in another tab.
 * - `left`: over; the page is on its way to sign-in.
 */
type SessionStatus = 'live' | 'held' | 'left'

let status: SessionStatus = 'live'
/** Goes up whenever the session changes, so late answers to requests from before can be told apart. */
let epoch = 0
/** Whether the API has confirmed a session since the page loaded or the last one ended. */
let confirmed = false
/** The last session ended by itself, rather than by signing out. */
let expired = false
/**
 * Why the person was signed out, for sign-in to say. After a support message
 * from the inactive-company block: `support-sent` once it has been sent
 * (Figma 6132:42136), `support-drafted` while it only opened in their email app.
 */
type SignOutNotice = 'support-sent' | 'support-drafted'
let notice: SignOutNotice | null = null
/** The dashboard page to go back to after signing in again. */
let returnPath: string | null = null

const listeners = new Set<() => void>()

function setStatus(next: SessionStatus): void {
  if (next === status) return
  status = next
  for (const listener of listeners) listener()
}

function sessionStatus(): SessionStatus {
  return status
}

function onSessionChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function sessionEpoch(): number {
  return epoch
}

/** The pages that can hold: only the dashboard has the banner that says what to do. */
function isDashboardPath(pathname: string): boolean {
  return /^\/dashboard(\/|$)/.test(pathname)
}

/** The pages that need a session. */
function isSignedInPath(pathname: string): boolean {
  return /^\/(dashboard|onboarding)(\/|$)/.test(pathname)
}

/** The job previews handed to another tab hold unsaved drafts, pay included. */
function clearJobPreviews(): void {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(JOB_PREVIEW_PREFIX)) window.localStorage.removeItem(key)
    }
  } catch {
    // Storage blocked: nothing was kept there either.
  }
}

/** Signing out leaves nothing behind. A session that only ran out keeps this for the next visit. */
function clearVerificationWaiting(): void {
  try {
    window.localStorage.removeItem(VERIFICATION_WAITING)
  } catch {
    // Storage blocked: nothing was kept there either.
  }
}

function leave(): void {
  epoch += 1
  confirmed = false
  clearSession()
  clearJobPreviews()
  setStatus('left')
}

/** The API answered as signed in. */
function confirmSession(): void {
  confirmed = true
  expired = false
  notice = null
  if (status === 'held') {
    epoch += 1
    setStatus('live')
  }
}

function signedOut(why: SignOutNotice | null = null): void {
  expired = false
  notice = why
  returnPath = null
  clearVerificationWaiting()
  leave()
}

/** The API answered 401: `saving` when it was to a save, or to a read a save needed. */
function sessionGone(saving: boolean): void {
  if (typeof window === 'undefined') return
  const { pathname, search } = window.location
  if (saving || !isSignedInPath(pathname)) {
    clearSession()
    if (saving && status === 'live' && isDashboardPath(pathname)) setStatus('held')
    return
  }
  // Held, the page's own reloads after the failed save get 401s too. And once
  // the page is leaving, its last requests have nothing to add.
  if (status !== 'live') return
  expired = confirmed
  returnPath = isDashboardPath(pathname) ? pathname + search : null
  leave()
}

/** The person moved on from the page that was held. Off the signed-in pages, the session is over. */
function releaseHold(pathname: string): void {
  if (status !== 'held') return
  if (isSignedInPath(pathname)) {
    epoch += 1
    setStatus('live')
  } else {
    leave()
  }
}

/** The ended session's last page is gone. */
function sessionLeft(): void {
  epoch += 1
  setStatus('live')
}

/** Whether sign-in should say that the session ended. False on a first visit and after signing out. */
function sessionExpired(): boolean {
  return expired
}

/** What sign-in should say after signing out, if anything. */
function signOutNotice(): SignOutNotice | null {
  return notice
}

/** Where to go once signed in: the page the last session ended on, else the dashboard. Read once. */
function takeReturnPath(): string {
  const path = returnPath ?? '/dashboard'
  returnPath = null
  return path
}

export {
  confirmSession,
  isSignedInPath,
  onSessionChange,
  releaseHold,
  sessionEpoch,
  sessionExpired,
  sessionGone,
  sessionLeft,
  sessionStatus,
  signedOut,
  signOutNotice,
  takeReturnPath,
}
export type { SessionStatus, SignOutNotice }
