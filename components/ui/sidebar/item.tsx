'use client'

import Link from 'next/link'
import { useState } from 'react'

import { Notification } from '../notification/notification'
import { Skeleton } from '../skeleton/skeleton'
import { Tooltip } from '../tooltip/tooltip'
import { TOOLTIP_TIMING, TOOLTIP_TRIGGER, useTooltipGroup } from '../tooltip/tooltip-motion'

import { SIDEBAR_TOOLTIP } from './sidebar.figma'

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
   * to a dot, since there is no room for either on the 49px rail.
   */
  collapsed?: boolean
  /**
   * Not in Figma: an entry whose page isn't ready yet. It keeps its place in
   * the list in the tertiary text colour, with no hover, and can't be clicked
   * or focused.
   */
  disabled?: boolean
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
const disabledClasses = 'cursor-not-allowed text-text-tertiary'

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
  disabled = false,
  onClick,
  className = '',
}: SidebarItemProps) {
  // Where the collapsed rail's tooltip sits (kept after it hides, so it can
  // fade out in place), and whether it's showing.
  const [tooltipAt, setTooltipAt] = useState<{ top: number; left: number } | null>(null)
  const [tooltipShown, setTooltipShown] = useState<TooltipShown>(false)
  useTooltipGroup(collapsed)

  if (loading) {
    return (
      <div
        aria-hidden="true"
        // Figma's loading row (skeleton.figma.ts): 5px top and bottom, so the bar is 17px.
        className={`flex h-[27px] items-center gap-[8px] rounded-sm-7 py-[5px] transition-[width,padding] duration-200 ease-out-strong motion-reduce:transition-none ${collapsed ? 'w-[33px] px-[10px]' : 'w-full px-[8px]'} ${className}`}
      >
        <Skeleton className="h-full w-full" />
      </div>
    )
  }

  const iconBox = icon && (
    <span
      // Closed, the icon sits 2px further in (10px each side of the 33px item,
      // sidebar.figma.ts). A margin rather than the item's padding, so it eases
      // with the sidebar's 200ms while the item keeps its 50ms colour fades.
      className={`flex size-[13px] shrink-0 items-center justify-center text-current transition-[margin] duration-200 ease-out-strong motion-reduce:transition-none ${
        collapsed ? 'ml-[2px]' : 'ml-0'
      }`}
      aria-hidden="true"
    >
      {icon}
    </span>
  )

  // Not in Figma: the label (and any count) stays while the sidebar closes,
  // fading out over 100ms as the item narrows and clips it, so nothing pops
  // away. Opening, it fades back in over 150ms, 50ms in, once there's room.
  const content = (
    <>
      {iconBox}
      <span
        aria-hidden={collapsed || undefined}
        className={`flex min-w-0 flex-1 items-center gap-[8px] transition-opacity ease-out-strong ${
          collapsed ? 'opacity-0 duration-100' : 'opacity-100 delay-50 duration-150'
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-[6px]">
          <span
            className={`min-w-0 text-body-s leading-[19.5px] font-medium text-current ${
              collapsed ? 'whitespace-nowrap' : 'truncate'
            }`}
          >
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
      {/* A count has nowhere to render on the rail, so it becomes the 4px red
          dot, pinned to the item's top-right corner as in Figma. Not in Figma:
          it fades in over 100ms once the item has narrowed (100ms in), rather
          than riding in from the open item's far edge. */}
      {collapsed && (notificationCount !== undefined || unread) && (
        <span className="absolute top-0 right-0 flex transition-opacity delay-100 duration-100 ease-out-strong starting:opacity-0">
          <Notification size="small" />
        </span>
      )}
      {/* The tooltip stands in for the hidden label. */}
      {collapsed && tooltipAt ? (
        <SidebarTooltip label={label} at={tooltipAt} shown={tooltipShown} />
      ) : null}
    </>
  )

  const sharedClasses = `group/item relative flex h-[27px] w-full items-center gap-[8px] rounded-sm-7 px-[8px] py-[7px] transition-colors duration-50 ${disabled ? disabledClasses : active ? activeClasses : restClasses} ${className}`
  // The item's width lives on this frame, so it can ease with the sidebar
  // (200ms, strong ease-out; Not in Figma) while the item keeps its own 50ms
  // colour fades. Collapsed, it clips the fading label to the 33px item.
  const frame = (node: ReactNode) => (
    <span
      className={`flex rounded-sm-7 transition-[width] duration-200 ease-out-strong motion-reduce:transition-none ${
        collapsed ? 'w-[33px] overflow-hidden' : 'w-full'
      }`}
    >
      {node}
    </span>
  )
  const showTooltip = (element: HTMLElement, by: 'pointer' | 'key' = 'pointer') => {
    if (!collapsed) return
    const rect = element.getBoundingClientRect()
    setTooltipAt({ top: rect.top, left: rect.left })
    setTooltipShown(by)
  }
  const sharedProps: Pick<
    AnchorHTMLAttributes<HTMLAnchorElement> & ButtonHTMLAttributes<HTMLButtonElement>,
    'onClick' | 'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onBlur'
  > & {
    'data-has-tooltip'?: ''
    'aria-current'?: 'page'
    'aria-label'?: string
  } = {
    ...(collapsed ? TOOLTIP_TRIGGER : {}),
    onClick: onClick as MouseEventHandler<HTMLAnchorElement & HTMLButtonElement>,
    onMouseEnter: (event) => showTooltip(event.currentTarget),
    onMouseLeave: () => setTooltipShown(false),
    onFocus: (event) =>
      showTooltip(
        event.currentTarget,
        event.currentTarget.matches(':focus-visible') ? 'key' : 'pointer',
      ),
    onBlur: () => setTooltipShown(false),
    'aria-current': active ? 'page' : undefined,
    // Collapsed hides the text, so the name has to come from somewhere.
    'aria-label': collapsed ? label : undefined,
  }

  if (disabled) {
    // A span, not a link or button: nothing to click, and nothing for the
    // keyboard to stop on. The rail still shows its tooltip on hover.
    return frame(
      <span
        aria-disabled="true"
        {...(collapsed ? TOOLTIP_TRIGGER : {})}
        aria-label={collapsed ? label : undefined}
        className={sharedClasses}
        onMouseEnter={(event) => showTooltip(event.currentTarget)}
        onMouseLeave={() => setTooltipShown(false)}
      >
        {content}
      </span>,
    )
  }

  if (href) {
    // Link, not <a>: a plain link reloads the whole page, which resets the
    // sidebar (open groups, scroll) on every click.
    return frame(
      <Link href={href} className={sharedClasses} {...sharedProps}>
        {content}
      </Link>,
    )
  }

  return frame(
    <button type="button" className={`${sharedClasses} text-left`} {...sharedProps}>
      {content}
    </button>,
  )
}

/** Whether the tooltip shows, and what brought it: the keyboard's has no motion. */
type TooltipShown = false | 'pointer' | 'key'

/**
 * The closed rail's label: Figma's Tool tip, Small, Left (SIDEBAR_TOOLTIP),
 * coming and going as every tooltip does.
 */
function SidebarTooltip({
  label,
  at,
  shown,
}: {
  label?: string
  at: { top: number; left: number }
  shown: TooltipShown
}) {
  return (
    // Hidden from AT: the control already carries the label as its name. Fixed
    // to the viewport rather than absolutely placed: the nav list scrolls, and
    // a scroll container clips anything that pokes out sideways.
    <span
      aria-hidden="true"
      style={{
        top: at.top + SIDEBAR_TOOLTIP.offset.top,
        left: at.left + SIDEBAR_TOOLTIP.offset.left,
      }}
      // Its motion isn't Figma's 50ms fade (tooltip-motion.ts). Not shown, it
      // waits at the start of its entrance, so it goes at once.
      className={`pointer-events-none fixed z-50 flex origin-left ${
        shown
          ? `scale-100 opacity-100 starting:opacity-0 motion-safe:starting:scale-[0.97] ${shown === 'key' ? 'transition-none' : `transition-[opacity,scale] ${TOOLTIP_TIMING}`}`
          : 'opacity-0 transition-none motion-safe:scale-[0.97]'
      }`}
    >
      <Tooltip size={SIDEBAR_TOOLTIP.size} direction={SIDEBAR_TOOLTIP.direction}>
        {label}
      </Tooltip>
    </span>
  )
}

export { SidebarItem }
export type { SidebarItemProps }
