import { useMemo, useSyncExternalStore } from 'react'

import { safeHtml } from './safe-html'

const never = () => () => undefined

/**
 * `safeHtml` for dangerouslySetInnerHTML. A page drawn on the server starts
 * empty and gets its HTML as soon as the browser can check it.
 * `clean` is for HTML with a cleaner of its own; pass the same function each time.
 */
function useSafeHtml(html: string, clean = safeHtml): { __html: string } {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
  return useMemo(() => ({ __html: inBrowser ? clean(html) : '' }), [html, clean, inBrowser])
}

export { useSafeHtml }
