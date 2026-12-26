'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { Tooltip } from './tooltip'
import { TOOLTIP_TIMING, TOOLTIP_TRIGGER, useTooltipGroup } from './tooltip-motion'

interface HoverTooltipProps {
  /** The tooltip's words. Give the wrapped thing the same name for screen readers. */
  label: ReactNode
  /** A second, grey line: draws Figma's Large tooltip instead of Small. */
  subText?: ReactNode
  /** Always under the thing, for the page's top bar, as Figma 9270:377328 has it. */
  below?: boolean
  children: ReactNode
  className?: string
}

/** Figma's Icon Button tooltip sits 7px above its button; this uses the same gap. */
const GAP = 7
/** Figma has the header's tooltip a little lower under its avatar (9270:377328). */
const GAP_BELOW = 8.5
/** Small is 22px tall; with the gap, the room it needs above the thing. */
const ROOM = 22 + GAP

/** The top of the nearest part of the page that scrolls up and down, or the window's. */
function roomTop(element: HTMLElement): number {
  for (let part = element.parentElement; part; part = part.parentElement) {
    if (part === document.body || part === document.documentElement) break
    // A table that only scrolls sideways also computes `auto` here, but has
    // nothing to scroll up and down.
    if (part.scrollHeight <= part.clientHeight) continue
    if (/auto|scroll/.test(getComputedStyle(part).overflowY)) {
      return Math.max(0, part.getBoundingClientRect().top)
    }
  }
  return 0
}

/**
 * Our Tooltip (Small, or Large with a `subText`) on hover or keyboard focus, for something that isn't an
 * Icon Button, such as a row's 10px Following mark. It's drawn in a fixed
 * layer, so a table that scrolls sideways (and so clips) can't cut it off:
 * centred above the thing, arrow down, as Figma's Icon Button tooltip (the
 * user's call, 21 Dec). It goes under only when there's no room above: by the
 * window's top edge, or by the top of the page part it scrolls in, so it never
 * covers the bar over that (the user's call, 22 Dec).
 * Comes and goes like Icon Button's (tooltip-motion.ts). Not in Figma, which
 * only puts tooltips on Icon Buttons and the closed sidebar.
 */
function HoverTooltip({
  label,
  subText,
  below = false,
  children,
  className = '',
}: HoverTooltipProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [at, setAt] = useState<{ x: number; top: number; above: boolean } | null>(null)
  // Reached with the keyboard: no wait and no motion.
  const [byKey, setByKey] = useState(false)
  useTooltipGroup()

  function show() {
    const element = ref.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const above = !below && rect.top - ROOM >= roomTop(element)
    const under = rect.bottom + (below ? GAP_BELOW : GAP)
    setAt({ x: rect.left + rect.width / 2, top: above ? rect.top - GAP : under, above })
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
        {...TOOLTIP_TRIGGER}
        className={`inline-flex ${className}`}
        onPointerEnter={() => {
          setByKey(false)
          show()
        }}
        onPointerLeave={hide}
        onFocus={(event) => {
          setByKey(event.target.matches(':focus-visible'))
          show()
        }}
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
              className={`pointer-events-none fixed z-[60] flex -translate-x-1/2 starting:opacity-0 motion-safe:starting:scale-[0.97] ${byKey ? 'transition-none' : `transition-[opacity,scale] ${TOOLTIP_TIMING}`} ${at.above ? 'origin-bottom -translate-y-full' : 'origin-top'}`}
            >
              <Tooltip
                size={subText ? 'large' : 'small'}
                direction={at.above ? 'down' : 'top'}
                subText={subText}
                fitTitle={Boolean(subText)}
              >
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
