'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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
  /** Not shown, as while the thing's own menu is open. */
  off?: boolean
  children: ReactNode
  className?: string
}

/** Figma's Icon Button tooltip sits 7px above its button; this uses the same gap. */
const GAP = 7
/** Figma has the header's tooltip a little lower under its avatar (9270:377328). */
const GAP_BELOW = 8.5
/** Small is 22px tall; with the gap, the room it needs above the thing. */
const ROOM = 22 + GAP

/** The least space between a tooltip and the window's side. */
const EDGE = 4

const PLACES = {
  above: { direction: 'down', className: 'origin-bottom -translate-x-1/2 -translate-y-full' },
  below: { direction: 'top', className: 'origin-top -translate-x-1/2' },
  left: { direction: 'right', className: 'origin-right -translate-x-full -translate-y-1/2' },
} as const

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
 * covers the bar over that (the user's call, 22 Dec). Where the window's right
 * edge would cut it off, it goes to the left of the thing instead.
 * Comes and goes like Icon Button's (tooltip-motion.ts). Not in Figma, which
 * only puts tooltips on Icon Buttons and the closed sidebar.
 */
function HoverTooltip({
  label,
  subText,
  below = false,
  off = false,
  children,
  className = '',
}: HoverTooltipProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const [at, setAt] = useState<{ x: number; top: number; place: keyof typeof PLACES } | null>(null)
  const tip = useRef<HTMLSpanElement>(null)
  // Reached with the keyboard: no wait and no motion.
  const [byKey, setByKey] = useState(false)
  useTooltipGroup()

  function show() {
    const element = ref.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const above = !below && rect.top - ROOM >= roomTop(element)
    const under = rect.bottom + (below ? GAP_BELOW : GAP)
    setAt({
      x: rect.left + rect.width / 2,
      top: above ? rect.top - GAP : under,
      place: above ? 'above' : 'below',
    })
  }
  const hide = () => setAt(null)

  // Its size is only known once it's drawn; moved before it's painted.
  useLayoutEffect(() => {
    if (!at || at.place === 'left' || !ref.current || !tip.current) return
    const { offsetWidth: width, offsetHeight: height } = tip.current
    const rect = ref.current.getBoundingClientRect()
    // A tall one, such as a list, needs more room than `show` asked for. It stays
    // above where the window has no room under the thing either.
    if (
      at.place === 'above' &&
      rect.top - GAP - height < roomTop(ref.current) &&
      rect.bottom + GAP + height <= window.innerHeight - EDGE
    ) {
      setAt({ ...at, top: rect.bottom + GAP, place: 'below' })
      return
    }
    if (at.x + width / 2 <= window.innerWidth - EDGE || rect.left - GAP - width < EDGE) return
    setAt({ x: rect.left - GAP, top: rect.top + rect.height / 2, place: 'left' })
  }, [at])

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
      {at && !off && typeof document !== 'undefined'
        ? createPortal(
            <span
              ref={tip}
              aria-hidden="true"
              data-hover-tooltip=""
              style={{ left: at.x, top: at.top }}
              className={`pointer-events-none fixed z-[60] flex starting:opacity-0 motion-safe:starting:scale-[0.97] ${byKey ? 'transition-none' : `transition-[opacity,scale] ${TOOLTIP_TIMING}`} ${PLACES[at.place].className}`}
            >
              <Tooltip
                size={subText ? 'large' : 'small'}
                direction={PLACES[at.place].direction}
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
