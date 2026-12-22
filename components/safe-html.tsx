'use client'

import { useSafeHtml } from '@/lib/use-safe-html'

import type { ReactElement } from 'react'

/** HTML someone wrote, such as a job description, with only its text and formatting (lib/safe-html.ts). */
function SafeHtml({ html, className }: { html: string; className?: string }): ReactElement {
  return <div className={className} dangerouslySetInnerHTML={useSafeHtml(html)} />
}

export { SafeHtml }
