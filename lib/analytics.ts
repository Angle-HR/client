import { sendGAEvent } from '@next/third-parties/google'

/**
 * Google Analytics runs on the public marketing pages, `app/(open-hr)`, once the visitor has said
 * yes, and nowhere else. Other pages have candidates, employees and private links in them.
 */

type AnalyticsConsent = 'granted' | 'denied'

const STORAGE_KEY = 'analyticsConsent'

/** Where `app/(open-hr)` is served: the landing build puts /landing at `/` and adds /privacy. */
const MARKETING_PATHS = ['/', '/landing', '/privacy', '/privacy-policy', '/success', '/terms']

/** The build's analytics ID. Without one there is nothing to load, and nothing to ask about. */
const analyticsId = (): string | undefined => process.env.NEXT_PUBLIC_GA_ID || undefined

/** The choice when storage is blocked, so it holds until the page is left. */
let unsaved: AnalyticsConsent | undefined
let settingsOpen = false
const listeners = new Set<() => void>()
const notify = (): void => listeners.forEach((listener) => listener())

function subscribeAnalytics(listener: () => void): () => void {
  listeners.add(listener)
  // A choice made in another tab.
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** Global Privacy Control, a browser setting that the privacy policy says we take as a no. */
const hasPrivacySignal = (): boolean =>
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true

/** What the visitor chose, or undefined if they haven't been asked. */
function readAnalyticsConsent(): AnalyticsConsent | undefined {
  if (hasPrivacySignal()) return 'denied'
  if (unsaved) return unsaved
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'granted' || value === 'denied' ? value : undefined
  } catch {
    return undefined
  }
}

const isCookieSettingsOpen = (): boolean => settingsOpen

function openCookieSettings(): void {
  settingsOpen = true
  notify()
}

function closeCookieSettings(): void {
  settingsOpen = false
  notify()
}

function chooseAnalyticsConsent(choice: AnalyticsConsent): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, choice)
    unsaved = undefined
  } catch {
    unsaved = choice
  }
  closeCookieSettings()
}

/** Google sets `_ga` and `_ga_<id>` on the widest domain it can, so each one is tried. */
function removeAnalyticsCookies(): void {
  const labels = window.location.hostname.split('.')
  const domains = labels.map((_, index) => `; domain=${labels.slice(index).join('.')}`)
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0] ?? ''
    if (!/^_ga(_|$)/.test(name)) continue
    for (const domain of ['', ...domains]) {
      document.cookie = `${name}=; path=/; max-age=0${domain}`
    }
  }
}

function isAnalyticsAllowed(): boolean {
  const path = window.location.pathname.replace(/(.)\/$/, '$1')
  return (
    analyticsId() !== undefined &&
    MARKETING_PATHS.includes(path) &&
    readAnalyticsConsent() === 'granted'
  )
}

/**
 * Runs once `<GoogleAnalytics>` has rendered and before its script loads. Moving to another page in
 * the app doesn't unload the script, and it can record address changes by itself. So its own off
 * switch (`ga-disable-<id>`, which it reads before recording anything) answers for the page and the
 * choice of that moment. What it recorded before a no can still go out with its next batch, within
 * seconds.
 */
function prepareAnalytics(id: string): void {
  Object.defineProperty(window, `ga-disable-${id}`, {
    configurable: true,
    get: () => !isAnalyticsAllowed(),
  })
  const page = window as Window & { dataLayer?: unknown[] }
  page.dataLayer ??= []
  // Visitors are asked about analytics only, so nothing for advertising.
  sendGAEvent('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
}

/** Records an event if this visitor and page allow it. */
function trackEvent(name: string, params: Record<string, string>): void {
  if (isAnalyticsAllowed()) sendGAEvent('event', name, params)
}

export {
  analyticsId,
  chooseAnalyticsConsent,
  closeCookieSettings,
  hasPrivacySignal,
  isAnalyticsAllowed,
  isCookieSettingsOpen,
  MARKETING_PATHS,
  openCookieSettings,
  prepareAnalytics,
  readAnalyticsConsent,
  removeAnalyticsCookies,
  subscribeAnalytics,
  trackEvent,
}
export type { AnalyticsConsent }
