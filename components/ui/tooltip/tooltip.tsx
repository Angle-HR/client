'use client'

import {
  forwardRef,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react'

import { tooltipOutline } from './tooltip-shape'

import type { TooltipDirection, TooltipSize } from './tooltip.figma'

// All values from tooltip.figma.ts (Figma 9233:462982). Class strings are
// spelled out so Tailwind can see them.

const BOX: Record<TooltipSize, string> = {
  // A row, 6px top and bottom, 8px each side, at least 22px tall, one line.
  small: 'min-h-[22px] items-center px-[8px] py-[6px] whitespace-nowrap',
  // A column, 10px all round and 10px apart, the texts at the start.
  large: 'flex-col items-start gap-[10px] p-[10px]',
}

/** Before the box is measured (server render): Figma's box without its arrow. */
const UNMEASURED: Record<TooltipSize, string> = {
  small: 'rounded-sm-6',
  large: 'rounded-lg-12',
}
const UNMEASURED_LOOK =
  'bg-bg-black shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-light),0_2px_4px_#00000014,0_0_4px_#00000005]'

/** general shadow/small, round the whole shape. */
const SHADOW = '[filter:drop-shadow(0_2px_4px_#00000014)_drop-shadow(0_0_4px_#00000005)]'

interface TooltipProps extends HTMLAttributes<HTMLSpanElement> {
  /** Figma's Size. `small` is one label; `large` is a title over a sub-text. */
  size?: TooltipSize
  /** Which way the arrow points, at the thing the tooltip is about: Figma's Direction. */
  direction?: TooltipDirection
  /** Small's label, or Large's title. */
  children: ReactNode
  /** Large's sub-text, in text/Tetiary under the title. */
  subText?: ReactNode
  /**
   * Not in Figma: Large's title counts towards the width too, up to 240px, so
   * a person's name isn't wrapped to a short sub-text such as "Can view".
   */
  fitTitle?: boolean
}

/**
 * Figma's Tool tip: a black label whose box and arrow are one shape, with one
 * 0.5px stroke round both. It only draws the tooltip; whoever shows it places
 * it (see Icon Button's `tooltip` and the sidebar's closed rail).
 */
const Tooltip = forwardRef<HTMLSpanElement, TooltipProps>(function Tooltip(
  {
    size = 'small',
    direction = 'down',
    children,
    subText,
    fitTitle = false,
    className = '',
    role = 'tooltip',
    ...props
  },
  ref,
) {
  const boxRef = useRef<HTMLSpanElement | null>(null)
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  // useId's colons aren't safe in url(#…).
  const clipId = `tooltip-${useId().replace(/[^\w-]/g, '')}`

  useLayoutEffect(() => {
    const element = boxRef.current
    if (!element) return
    const update = (width: number, height: number) =>
      setBox((current) =>
        current && current.width === width && current.height === height
          ? current
          : { width, height },
      )
    // Measured before the first paint, so the shape never shows at the wrong size…
    const rect = element.getBoundingClientRect()
    update(rect.width, rect.height)
    // …and again whenever the text changes it. The border box isn't scaled by
    // transforms, so this corrects a first measure taken mid-animation.
    const observer = new ResizeObserver(([entry]) => {
      const size = entry?.borderBoxSize?.[0]
      if (size) update(size.inlineSize, size.blockSize)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const outline = box ? tooltipOutline(size, direction, box.width, box.height) : null
  const large = size === 'large'

  return (
    <span
      ref={mergeRefs(ref, boxRef)}
      role={role}
      data-size={size}
      data-direction={direction}
      className={`relative inline-flex ${BOX[size]} ${fitTitle ? 'w-max max-w-[240px]' : ''} ${outline ? '' : `${UNMEASURED[size]} ${UNMEASURED_LOOK}`} ${className}`}
      {...props}
    >
      {outline && (
        // The box and arrow as one path. The stroke is 1px on the path,
        // clipped to the inside: Figma's 0.5px inside stroke.
        <svg
          aria-hidden="true"
          width={outline.width}
          height={outline.height}
          viewBox={`0 0 ${outline.width} ${outline.height}`}
          style={{ left: outline.left, top: outline.top }}
          className={`pointer-events-none absolute overflow-visible ${SHADOW}`}
        >
          <defs>
            <clipPath id={clipId}>
              <path d={outline.d} />
            </clipPath>
          </defs>
          <path d={outline.d} className="fill-bg-black" />
          <path
            d={outline.d}
            clipPath={`url(#${clipId})`}
            strokeWidth={1}
            strokeLinejoin="miter"
            className="fill-none stroke-border-transparent-light"
          />
        </svg>
      )}
      {large ? (
        <>
          {/* The title fills the width the sub-text sets, and wraps to it, as in Figma. */}
          <span
            className={`relative text-trim-cap-lines text-body-xs leading-19_2 font-medium text-text-inverted ${fitTitle ? '[overflow-wrap:anywhere]' : subText ? 'self-stretch [contain:inline-size]' : 'whitespace-nowrap'}`}
          >
            {children}
          </span>
          {subText && (
            // Not in Figma: a sub-text wider than the space the tooltip has
            // wraps (an email breaks anywhere) instead of running out of the
            // box; one that fits stays on one line and sets the width.
            <span className="relative text-trim-cap-lines [overflow-wrap:anywhere] text-body-xs leading-19_2 font-regular text-text-tertiary">
              {subText}
            </span>
          )}
        </>
      ) : (
        <span className="relative text-trim-cap text-body-s leading-19_5 font-medium text-text-inverted">
          {children}
        </span>
      )}
    </span>
  )
})

function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (value: T | null) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(value)
      else if (ref) (ref as { current: T | null }).current = value
    }
  }
}

export { Tooltip }
export type { TooltipProps }
