'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'

import { Button } from '@/components/ui/button/button'
import {
  analyticsId,
  chooseAnalyticsConsent,
  closeCookieSettings,
  hasPrivacySignal,
  isCookieSettingsOpen,
  readAnalyticsConsent,
  subscribeAnalytics,
} from '@/lib/analytics'

/**
 * Asks once whether analytics may run, and again from "Cookie settings" in the footer. It doesn't
 * block the page. Both answers look the same and take one click. Not in Figma.
 */
function CookieBanner() {
  // The server can't know the answer, so it never draws the banner.
  const answered = useSyncExternalStore(
    subscribeAnalytics,
    () => readAnalyticsConsent() !== undefined,
    () => true,
  )
  const reopened = useSyncExternalStore(subscribeAnalytics, isCookieSettingsOpen, () => false)
  if (!analyticsId() || (answered && !reopened)) return null
  return <Banner key={String(reopened)} reopened={reopened} />
}

function Banner({ reopened }: { reopened: boolean }) {
  const ref = useRef<HTMLElement>(null)

  // Opened from the footer: go to it, and back to the link when it closes.
  useEffect(() => {
    if (!reopened) return
    const opener = document.activeElement
    ref.current?.focus()
    return () => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [reopened])

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="Cookie settings"
      className="cookie-banner fixed inset-x-[16px] bottom-[16px] z-50 flex flex-col gap-[16px] rounded-[12px] border border-[color:var(--color-dark-grey-4)] bg-[color:var(--color-dark-grey-1)] p-[16px] text-[0.8125rem] leading-[19.5px] text-[color:var(--oh-text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bg-selection-controls-selected md:right-auto md:left-[32px] md:bottom-[32px] md:w-[360px]"
    >
      {hasPrivacySignal() ? (
        <>
          <p>
            Analytics cookies are off, because your browser sends the Global Privacy Control signal.
          </p>
          <div className="flex">
            <Button className="flex-1" onClick={closeCookieSettings}>
              Close
            </Button>
          </div>
        </>
      ) : (
        <>
          <p>
            Can we use Google Analytics cookies to see how people find and use this website? They
            stay off unless you accept.{' '}
            <a
              href="/privacy-policy"
              className="rounded-sm-6 text-[color:var(--oh-text-primary)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bg-selection-controls-selected"
            >
              Privacy Policy
            </a>
          </p>
          {reopened && (
            <p className="text-[color:var(--oh-text-primary)]">
              They are {readAnalyticsConsent() === 'granted' ? 'on' : 'off'} now.
            </p>
          )}
          <div className="flex gap-[8px]">
            <Button className="flex-1" onClick={() => chooseAnalyticsConsent('denied')}>
              Reject
            </Button>
            <Button className="flex-1" onClick={() => chooseAnalyticsConsent('granted')}>
              Accept
            </Button>
          </div>
        </>
      )}
    </section>
  )
}

export { CookieBanner }
