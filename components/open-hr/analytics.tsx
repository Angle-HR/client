'use client'

import { GoogleAnalytics } from '@next/third-parties/google'
import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react'

import {
  analyticsId,
  prepareAnalytics,
  readAnalyticsConsent,
  removeAnalyticsCookies,
  subscribeAnalytics,
} from '@/lib/analytics'

/** Loads Google Analytics once the visitor has said yes. Only the marketing layout renders this. */
function Analytics() {
  const id = analyticsId()
  const consent = useSyncExternalStore(subscribeAnalytics, readAnalyticsConsent, () => undefined)
  // However the no arrived: here, in another tab, or from the browser's privacy signal.
  useEffect(() => {
    if (id && consent === 'denied') removeAnalyticsCookies()
  }, [id, consent])
  return id && consent === 'granted' ? <Tag id={id} /> : null
}

function Tag({ id }: { id: string }) {
  // A layout effect: next/script adds Google's script in an effect, which runs after this.
  useLayoutEffect(() => prepareAnalytics(id), [id])
  return <GoogleAnalytics gaId={id} />
}

export { Analytics }
