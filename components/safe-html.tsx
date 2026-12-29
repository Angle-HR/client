'use client'

import { safeHtml } from '@/lib/safe-html'
import { useSafeHtml } from '@/lib/use-safe-html'

import type { ReactElement } from 'react'

/** HTML someone wrote, such as a job description, with only its text and formatting (lib/safe-html.ts). */
function SafeHtml({
  html,
  className,
  clean = safeHtml,
}: {
  html: string
  className?: string
  /** A cleaner that builds on `safeHtml`; pass the same function each time. */
  clean?: (html: string) => string
}): ReactElement {
  return <div className={className} dangerouslySetInnerHTML={useSafeHtml(html, clean)} />
}

export { SafeHtml }
