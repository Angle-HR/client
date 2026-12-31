import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode, useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import OpenHrLayout from '@/app/(open-hr)/layout'
import { FooterBottom } from '@/components/open-hr/footer-bottom'
import {
  chooseAnalyticsConsent,
  isAnalyticsAllowed,
  MARKETING_PATHS,
  trackEvent,
} from '@/lib/analytics'

// next/script keeps what it loaded for good, so the tag itself is only marked here.
vi.mock('@next/third-parties/google', () => ({
  GoogleAnalytics: ({ gaId }: { gaId: string }) => {
    useEffect(() => void sent.push(['script loads']), [])
    return <i data-testid="tag">{gaId}</i>
  },
  sendGAEvent: (...command: unknown[]) => sent.push(command),
}))

const ID = 'G-TEST'
let sent: unknown[][] = []

const visit = (path: string) => window.history.replaceState(null, '', path)
const show = () =>
  render(
    <OpenHrLayout>
      <FooterBottom />
    </OpenHrLayout>,
  )
const banner = () => screen.queryByRole('region', { name: 'Cookie settings' })
const press = (name: string) => {
  const button = screen.getByRole('button', { name })
  button.focus()
  fireEvent.click(button)
}
/** What Google's script reads before it records anything. */
const isOff = () => (window as unknown as Record<string, unknown>)[`ga-disable-${ID}`]
const signal = (value: boolean | undefined) =>
  Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value })

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_GA_ID', ID)
  window.localStorage.clear()
  signal(undefined)
  visit('/landing')
  sent = []
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('analytics on the marketing pages', () => {
  it('waits for a yes, then loads, with advertising off', () => {
    show()
    expect(banner()).not.toBeNull()
    expect(screen.queryByTestId('tag')).toBeNull()
    trackEvent('waitlist_signup', {})
    expect(sent).toEqual([])

    press('Accept')
    expect(banner()).toBeNull()
    expect(screen.getByTestId('tag').textContent).toBe(ID)
    expect(sent).toEqual([
      ['consent', 'default', expect.objectContaining({ ad_storage: 'denied' })],
      ['script loads'],
    ])
    trackEvent('waitlist_signup', { method: 'landing_hero' })
    expect(sent.at(-1)).toEqual(['event', 'waitlist_signup', { method: 'landing_hero' }])
  })

  it('never loads after a no, and doesn’t ask again', () => {
    show()
    press('Reject')
    cleanup()
    show()
    expect(banner()).toBeNull()
    expect(screen.queryByTestId('tag')).toBeNull()
  })

  it('a yes can be taken back from the footer: sending stops and the cookies go', () => {
    chooseAnalyticsConsent('granted')
    document.cookie = '_ga=1; path=/'
    document.cookie = '_ga_TEST=1; path=/'
    document.cookie = 'session=keep; path=/'
    show()
    expect(isOff()).toBe(false)

    press('Cookie settings')
    expect(document.activeElement).toBe(banner())
    expect(banner()!.textContent).toContain('They are on now.')
    press('Reject')
    expect(isOff()).toBe(true)
    expect(screen.queryByTestId('tag')).toBeNull()
    expect(document.cookie).toBe('session=keep')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cookie settings' }))
  })

  it('Global Privacy Control is a no, even over an earlier yes', () => {
    chooseAnalyticsConsent('granted')
    document.cookie = '_ga=1; path=/'
    signal(true)
    show()
    expect(banner()).toBeNull()
    expect(screen.queryByTestId('tag')).toBeNull()
    press('Cookie settings')
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
    press('Close')
    expect(document.cookie).not.toContain('_ga')
    expect(banner()).toBeNull()
  })

  it('blocked storage: nothing until a yes, which holds until the page is left', () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    show()
    press('Accept')
    expect(banner()).toBeNull()
    expect(screen.getByTestId('tag')).toBeTruthy()
    vi.restoreAllMocks()
    chooseAnalyticsConsent('denied')
  })

  it('settings open in development too, where React runs every effect twice', () => {
    chooseAnalyticsConsent('denied')
    render(
      <StrictMode>
        <OpenHrLayout>
          <FooterBottom />
        </OpenHrLayout>
      </StrictMode>,
    )
    press('Cookie settings')
    expect(document.activeElement).toBe(banner())
    press('Reject')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cookie settings' }))
  })

  it('the page leaves room for the banner, so it never covers the footer links', () => {
    show()
    expect(banner()!.className).toContain('cookie-banner')
    const css = readFileSync('app/(open-hr)/theme.css', 'utf8')
    expect(css).toMatch(/\.open-hr:has\(\.cookie-banner\) \{\s*padding-bottom/)
    expect(css).toMatch(/html:has\(\.cookie-banner\) \{\s*scroll-padding-bottom/)
  })

  it('without an analytics ID there is nothing to ask', () => {
    vi.stubEnv('NEXT_PUBLIC_GA_ID', '')
    show()
    expect(banner()).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cookie settings' })).toBeNull()
  })
})

describe('analytics everywhere else', () => {
  it('a script loaded on a marketing page goes quiet on any other', () => {
    chooseAnalyticsConsent('granted')
    show()
    for (const path of [
      '/survey',
      '/offers/secret-token',
      '/dashboard/jobs',
      '/j/abc/apply',
      '/company/acme',
      '/invite',
      '/reset-password',
      '/landing/x',
      '/success-story',
    ]) {
      visit(path)
      expect(isOff(), path).toBe(true)
      expect(isAnalyticsAllowed(), path).toBe(false)
    }
    // The landing build adds a slash.
    for (const path of ['/', '/success', '/success/', '/privacy-policy']) {
      visit(path)
      expect(isOff(), path).toBe(false)
    }
  })

  it('the allowed addresses are the marketing pages’', () => {
    const pages = readdirSync('app/(open-hr)', { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `/${entry.name}`)
    // `/` and /privacy are the landing build's own (scripts/build-landing.mjs).
    expect([...pages, '/', '/privacy'].sort()).toEqual([...MARKETING_PATHS].sort())
  })

  it('no other file loads it', () => {
    const files = ['app', 'components', 'lib', 'providers'].flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => join(folder, file)),
    )
    const users = files.filter(
      (file) =>
        /\.(tsx?|mdx)$/.test(file) &&
        !file.includes('__tests__') &&
        /third-parties|googletagmanager|gtag\(/.test(readFileSync(file, 'utf8')),
    )
    expect(users.sort()).toEqual([
      'components/open-hr/analytics.tsx',
      'lib/analytics.ts',
      // Loads nothing: it lists what the marketing pages may load.
      'lib/security-policy.ts',
    ])
    // And only the marketing layout renders it.
    const layouts = files.filter(
      (file) =>
        /\.tsx$/.test(file) &&
        !file.includes('__tests__') &&
        readFileSync(file, 'utf8').includes('open-hr/analytics'),
    )
    expect(layouts).toEqual(['app/(open-hr)/layout.tsx'])
  })
})
