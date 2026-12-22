'use client'

import { analyticsId, openCookieSettings } from '@/lib/analytics'

/** Opens the cookie banner again, to change the answer. */
function CookieSettingsButton() {
  if (!analyticsId()) return null
  return (
    <button
      type="button"
      onClick={openCookieSettings}
      className="rounded-sm-6 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bg-selection-controls-selected"
    >
      Cookie settings
    </button>
  )
}

export { CookieSettingsButton }
