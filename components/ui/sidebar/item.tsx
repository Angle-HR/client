'use client'

import Link from 'next/link'
import { useId, useLayoutEffect, useRef, useState } from 'react'

import { Notification } from '../notification/notification'
import { Skeleton } from '../skeleton/skeleton'

import { SIDEBAR_TOOLTIP, sidebarTooltipOutline } from './sidebar.figma'

import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  MouseEventHandler,
  ReactNode,
} from 'react'

interface SidebarItemProps {
  label?: string
  icon?: ReactNode
  href?: string
  active?: boolean
  loading?: boolean
  notificationCount?: number
  /** Unread with no count to show — the bare red dot Figma puts on Schedule. */
  unread?: boolean
  /** Figma's "Show Tag": a Tag (xSmall in Figma) 6px after the label. Open sidebar only. */
  tag?: ReactNode
  /**
   * Icon-only rail. The label becomes a hover tooltip and any count collapses
   * to a dot, since there is no room for either at 52px wide.
   */
  collapsed?: boolean
  onClick?: () => void
  className?: string
}

// Built from sidebar.figma.ts (SIDEBAR_ITEM); sidebar-figma.test.tsx checks it.
// Rest has no fill. Hover and Click (the current page) fade in over 50ms with
// Figma's ease in, and back out over 50ms with its ease out. Figma's Click
// state has no hover, so the current page keeps its look under the pointer.
const restClasses =
  'text-text-secondary ease-figma-out hover:bg-bg-transparent-lighter hover:text-text-primary hover:ease-figma-in'
const activeClasses = 'bg-bg-transparent-light text-text-primary ease-figma-in'

function SidebarItem({
  label,
  icon,
  href,
  active = false,
  loading = false,
  notificationCount,
  unread = false,
  tag,
  collapsed = false,
  onClick,
  className = '',
}: SidebarItemProps) {
  // Where the collapsed rail's tooltip sits (kept after it hides, so it can
  // fade out in place), and whether it's showing.
  const [tooltipAt, setTooltipAt] = useState<{ top: number; left: number } | null>(null)
  const [tooltipShown, setTooltipShown] = useState(false)

  if (loading) {
    return (
      <div
        aria-hidden="true"
        // Figma's loading row (skeleton.figma.ts): 5px top and bottom, so the bar is 17px.
        className={`flex h-[27px] items-center gap-[8px] rounded-sm-7 px-[8px] py-[5px] ${collapsed ? 'w-[29px]' : 'w-full'} ${className}`}
      >
        <Skeleton className="h-full w-full" />
      </div>
    )
  }

  const iconBox = icon && (
    <span
      className="flex size-[13px] shrink-0 items-center justify-center text-current"
      aria-hidden="true"
    >
      {icon}
    </span>
  )

  const content = collapsed ? (
    <>
      {iconBox}
      {/* A count has nowhere to render on the rail, so it becomes the 4px red
          dot, pinned to the item's top-right corner as in Figma. */}
      {(notificationCount !== undefined || unread) && (
        <span className="absolute top-0 right-0 flex">
          <Notification size="small" />
        </span>
      )}
      {/* The tooltip stands in for the hidden label. */}
      {tooltipAt ? <SidebarTooltip label={label} at={tooltipAt} shown={tooltipShown} /> : null}
    </>
  ) : (
    <>
      {iconBox}
      <span className="flex min-w-0 flex-1 items-center gap-[8px]">
        <span className="flex min-w-0 flex-1 items-center gap-[6px]">
          <span className="min-w-0 truncate text-[13px] leading-[19.5px] font-medium text-current">
            {label}
          </span>
          {tag && <span className="flex shrink-0">{tag}</span>}
        </span>
        {notificationCount !== undefined && (
          <Notification
            withText
            plainText
            size="xlarge"
            count={notificationCount}
            className="shrink-0"
          />
        )}
        {notificationCount === undefined && unread && (
          <span className="flex w-[14px] shrink-0 justify-center">
            <Notification size="small" />
          </span>
        )}
      </span>
    </>
  )

  const sharedClasses = `group/item relative flex h-[27px] items-center gap-[8px] rounded-sm-7 px-[8px] py-[7px] transition-colors duration-50 ${collapsed ? 'w-[29px]' : 'w-full'} ${active ? activeClasses : restClasses} ${className}`
  const showTooltip = (element: HTMLElement) => {
    if (!collapsed) return
    const rect = element.getBoundingClientRect()
    setTooltipAt({ top: rect.top, left: rect.left })
    setTooltipShown(true)
  }
  const sharedProps: Pick<
    AnchorHTMLAttributes<HTMLAnchorElement> & ButtonHTMLAttributes<HTMLButtonElement>,
    'onClick' | 'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onBlur'
  > & {
    'aria-current'?: 'page'
    'aria-label'?: string
  } = {
    onClick: onClick as MouseEventHandler<HTMLAnchorElement & HTMLButtonElement>,
    onMouseEnter: (event) => showTooltip(event.currentTarget),
    onMouseLeave: () => setTooltipShown(false),
    onFocus: (event) => showTooltip(event.currentTarget),
    onBlur: () => setTooltipShown(false),
    'aria-current': active ? 'page' : undefined,
    // Collapsed hides the text, so the name has to come from somewhere.
    'aria-label': collapsed ? label : undefined,
  }

  if (href) {
    return (
      // Link, not <a>: a plain link reloads the whole page, which resets the
      // sidebar (open groups, scroll) on every click.
      <Link href={href} className={sharedClasses} {...sharedProps}>
        {content}
      </Link>
    )
  }

  return (
    <button type="button" className={`${sharedClasses} cursor-pointer text-left`} {...sharedProps}>
      {content}
    </button>
  )
}

/**
 * The closed rail's label: Figma's Tool tip, Small, Left (sidebar.figma.ts,
 * SIDEBAR_TOOLTIP), the box and its arrow drawn as one SVG shape so the 0.5px
 * stroke runs round both with no line where they meet. The box's width comes
 * from the label, measured before paint.
 */
function SidebarTooltip({
  label,
  at,
  shown,
}: {
  label?: string
  at: { top: number; left: number }
  shown: boolean
}) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const [boxWidth, setBoxWidth] = useState(0)
  // useId's colons and guillemets aren't safe in url(#…).
  const clipId = `sidebar-tooltip-${useId().replace(/[^\w-]/g, '')}`
  const { arrowWidth } = SIDEBAR_TOOLTIP.outline

  useLayoutEffect(() => {
    // Measured before the first paint, so the outline never shows at the wrong width.
    setBoxWidth(boxRef.current?.getBoundingClientRect().width ?? 0)
  }, [label])

  const outline = sidebarTooltipOutline(boxWidth)
  const svgWidth = Math.max(boxWidth, 2 * SIDEBAR_TOOLTIP.radius) + arrowWidth

  return (
    // Hidden from AT: the control already carries the label as its name. Fixed
    // to the viewport rather than absolutely placed: the nav list scrolls, and
    // a scroll container clips anything that pokes out sideways.
    <span
      ref={boxRef}
      aria-hidden="true"
      style={{ top: at.top + 2, left: at.left + 34 }}
      className={`pointer-events-none fixed z-50 flex h-[22px] items-center px-[8px] text-[13px] leading-[19.5px] font-medium whitespace-nowrap text-text-inverted transition-opacity duration-50 ${
        shown ? 'opacity-100 ease-figma-in starting:opacity-0' : 'opacity-0 ease-figma-out'
      }`}
    >
      {/* The shape starts at the arrow's tip, 5.69px left of the box. The
          stroke is 1px on the path, clipped to the inside: Figma's 0.5px
          inside stroke. Tool tip's shadows follow the whole shape. */}
      <svg
        aria-hidden="true"
        width={svgWidth}
        height={SIDEBAR_TOOLTIP.height}
        viewBox={`0 0 ${svgWidth} ${SIDEBAR_TOOLTIP.height}`}
        className="absolute top-0 -left-[5.694px] overflow-visible [filter:drop-shadow(0_2px_4px_#00000014)_drop-shadow(0_0_4px_#00000005)]"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={outline} />
          </clipPath>
        </defs>
        <path d={outline} className="fill-bg-black" />
        <path
          d={outline}
          clipPath={`url(#${clipId})`}
          strokeWidth={1}
          strokeLinejoin="miter"
          className="fill-none stroke-border-transparent-light"
        />
      </svg>
      <span className="relative">{label}</span>
    </span>
  )
}

export { SidebarItem }
export type { SidebarItemProps }
