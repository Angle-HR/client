'use client'

import { useEffect, useRef, useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'

/** How long a Copy button shows it has copied before the copy icon returns. */
const COPIED_MS = 1500

/** Whether something was just copied; call `showCopied` once it has been. */
function useCopied(): { copied: boolean; showCopied: () => void } {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  function showCopied(): void {
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), COPIED_MS)
  }
  return { copied, showCopied }
}

/**
 * The copy icon, turning into a clipboard with a tick once copied: the two sit on top of each
 * other and cross over (fade, scale), so a quick second click never makes them
 * jump. With reduced motion they only fade. Not in Figma: the user's call (22 Dec).
 */
function CopyIcon({
  copied,
  look = 'solid',
}: {
  copied: boolean
  look?: 'solid' | 'outline'
}): ReactElement {
  const icon = (shown: boolean): string =>
    `col-start-1 row-start-1 inline-flex transition-[opacity,scale] duration-[160ms] ease-out-strong motion-reduce:scale-100 ${
      shown ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
    }`
  return (
    <span className="inline-grid" data-copied={copied}>
      <span className={icon(!copied)}>
        <DashboardIcon name={`document-duplicate-${look}`} size={14} />
      </span>
      <span className={icon(copied)}>
        <DashboardIcon name={`clipboard-document-check-${look}`} size={14} />
      </span>
    </span>
  )
}

export { CopyIcon, useCopied }
