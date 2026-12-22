'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { routeForOnboarding } from '@/lib/auth-session'
import { useMe, useOnboardingStatus } from '@/lib/queries'
import { useSessionStatus } from '@/lib/use-session-status'

/** The gated onboarding pages, in the order the flow visits them. */
const ONBOARDING_ORDER = ['/onboarding', '/onboarding/workspace', '/onboarding/compliance']

/**
 * Where a visitor on `pathname` should be sent, given the step the server says
 * they are on (`target`), or `null` to stay.
 *
 * Earlier steps stay open: Back on a step takes you to one you have already
 * done, to check or change it, and its Continue saves again (the profile and
 * address saves are upserts). Only skipping ahead, a finished onboarding
 * (`/dashboard`) and the setup screen move you on.
 */
function resumeRedirect(pathname: string, target: string): string | null {
  if (target === pathname) return null
  const here = ONBOARDING_ORDER.indexOf(pathname)
  const there = ONBOARDING_ORDER.indexOf(target)
  if (here !== -1 && there !== -1 && here < there) return null
  return target
}

/**
 * Keeps every onboarding page on a step the server says the user has reached.
 *
 * This is the *only* gate on these pages. The draft in sessionStorage supplies
 * form defaults and nothing else: it is a convenience for one sitting, and it
 * disagrees with the server the moment someone switches device or clears their
 * browser. Two gates reading two sources would bounce a visitor between them,
 * so there is one gate and one source.
 *
 * `checking` covers both "still asking" and "about to move you", so a page can
 * render nothing rather than flash a step the user is being taken off.
 */
function useOnboardingResume(): { checking: boolean } {
  const router = useRouter()
  const pathname = usePathname()
  // The account query is the session check: it answers 401 without a session,
  // and it is what hands this page its CSRF token after a reload.
  useMe()
  const status = useOnboardingStatus()
  const signedOut = useSessionStatus() === 'left'

  const target = status.data ? routeForOnboarding(status.data) : null
  const redirect = target ? resumeRedirect(pathname, target) : null

  useEffect(() => {
    // Signed out, the session's own watcher goes to sign-in (providers/session.tsx).
    if (redirect && !signedOut) router.replace(redirect)
  }, [signedOut, redirect, router])

  // Any other failed call leaves the page rendered rather than stuck: it is a
  // transient error the step's own submit will surface.
  return { checking: status.isPending || redirect !== null || signedOut }
}

export { resumeRedirect, useOnboardingResume }
