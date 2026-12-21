'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { Tooltip } from './tooltip'

interface HoverTooltipProps {
  /** The tooltip's words. Give the wrapped thing the same name for screen readers. */
  label: ReactNode
  children: ReactNode
  className?: string
}

/** Figma's Icon Button tooltip sits 7px above its button; this uses the same gap. */
const GAP = 7
/** Small is 22px tall; with the gap, the room it needs above the thing. */
const ROOM = 22 + GAP

/**
 * Our Tooltip (Small) on hover or keyboard focus, for something that isn't an
 * Icon Button, such as a row's 10px Following mark. It's drawn in a fixed
 * layer, so a table that scrolls sideways (and so clips) can't cut it off:
 * centred above the thing, arrow down, as Figma's Icon Button tooltip (the
 * user's call, 21 Dec). It goes under only when the window's top edge would
 * cut it off.
 * Fades in over 100ms like Icon Button's; goes at once. Not in Figma, which
 * only puts tooltips on Icon Buttons and the closed sidebar.
 */
function HoverTooltip({ label, children, className = '' }: HoverTooltipProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [at, setAt] = useState<{ x: number; top: number; above: boolean } | null>(null)

  function show() {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const above = rect.top - ROOM >= 0
    setAt({ x: rect.left + rect.width / 2, top: above ? rect.top - GAP : rect.bottom + GAP, above })
  }
  const hide = () => setAt(null)

  // It would stay where it was while the page moved under it.
  useEffect(() => {
    if (!at) return
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [at])

  return (
    <>
      <span
        ref={ref}
        className={`inline-flex ${className}`}
        onPointerEnter={show}
        onPointerLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>
      {at && typeof document !== 'undefined'
        ? createPortal(
            <span
              aria-hidden="true"
              data-hover-tooltip=""
              style={{ left: at.x, top: at.top }}
              className={`pointer-events-none fixed z-[60] flex -translate-x-1/2 transition-opacity duration-100 ease-figma-in starting:opacity-0 ${at.above ? '-translate-y-full' : ''}`}
            >
              <Tooltip size="small" direction={at.above ? 'down' : 'top'}>
                {label}
              </Tooltip>
            </span>,
            document.body,
          )
        : null}
    </>
  )
}

export { HoverTooltip }
export type { HoverTooltipProps }
