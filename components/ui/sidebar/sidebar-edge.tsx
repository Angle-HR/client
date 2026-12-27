'use client'

import { useRef, useState, useSyncExternalStore } from 'react'

import {
  SIDEBAR_WIDTH,
  clampSidebarWidth,
  readSidebarWidth,
  saveSidebarWidth,
  subscribeSidebarWidth,
} from '@/lib/sidebar-width'

import type { KeyboardEvent, PointerEvent } from 'react'

/** Dragged narrower than this, the sidebar closes; back past it, it opens again. */
const CLOSE_BELOW = 140
/** Moving less than this is a click. */
const CLICK_SLOP = 4
/** The sidebar's own open and close (sidebar.tsx). */
const TOGGLE_MS = 200
const KEY_STEP = 10

interface SidebarEdgeProps {
  collapsed: boolean
  onToggle: () => void
}

/**
 * Not in Figma (the user's call, 27 Dec): the line between the sidebar and the
 * page. A click closes or opens the sidebar; dragging it makes the sidebar wider
 * or narrower, and closes it when it's pulled far enough in. It follows the
 * pointer exactly, except as it closes or opens, which eases as the toggle does.
 * The line is darkest level with the pointer, fades out to both ends, and darkens
 * as it's dragged.
 * Not on touch screens, where it would catch scrolling; the toggle is there.
 */
function SidebarEdge({ collapsed, onToggle }: SidebarEdgeProps) {
  const drag = useRef<{
    x: number
    width: number
    moved: boolean
    closed: boolean
    toggledAt: number
    open: number | null
  } | null>(null)
  const line = useRef<HTMLSpanElement>(null)
  const [dragging, setDragging] = useState(false)
  const width = useSyncExternalStore(
    subscribeSidebarWidth,
    readSidebarWidth,
    () => SIDEBAR_WIDTH.min,
  )

  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    drag.current = {
      x: event.clientX,
      width: collapsed ? SIDEBAR_WIDTH.rail : width,
      moved: false,
      closed: collapsed,
      toggledAt: -Infinity,
      open: null,
    }
  }

  // Set on the line itself, so it keeps up without a render.
  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = line.current?.getBoundingClientRect()
    if (box) line.current?.style.setProperty('--edge-y', `${event.clientY - box.top}px`)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    follow(event)
    const now = drag.current
    const sidebar = event.currentTarget.parentElement
    if (!now || !sidebar) return
    const by = event.clientX - now.x
    if (!now.moved && Math.abs(by) < CLICK_SLOP) return
    if (!now.moved) setDragging(true)
    now.moved = true

    const wanted = now.width + by
    const closed = wanted < CLOSE_BELOW
    if (closed !== now.closed) {
      now.closed = closed
      now.toggledAt = event.timeStamp
      onToggle()
    }
    if (!closed) {
      now.open = clampSidebarWidth(wanted)
      // On the sidebar itself, not the page, so only it is restyled as it moves.
      sidebar.style.setProperty('--sidebar-open', `${now.open}px`)
    }
    sidebar.toggleAttribute('data-resizing', event.timeStamp - now.toggledAt > TOGGLE_MS)
  }

  function finish(event: PointerEvent<HTMLDivElement>, released: boolean) {
    const now = drag.current
    if (!now) return
    drag.current = null
    setDragging(false)
    // Closed by the drag, it keeps the width it had for the next time it opens.
    if (now.moved && !now.closed && now.open !== null) saveSidebarWidth(now.open)
    const sidebar = event.currentTarget.parentElement
    sidebar?.style.removeProperty('--sidebar-open')
    sidebar?.removeAttribute('data-resizing')
    if (released && !now.moved) onToggle()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const wider = event.key === 'ArrowRight'
    if (event.key === 'Enter') onToggle()
    else if (wider || event.key === 'ArrowLeft') {
      if (collapsed ? wider : !wider && width === SIDEBAR_WIDTH.min) onToggle()
      else if (!collapsed) saveSidebarWidth(width + (wider ? KEY_STEP : -KEY_STEP))
    } else return
    event.preventDefault()
    // From the keyboard it's darkest in the middle.
    line.current?.style.removeProperty('--edge-y')
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Sidebar width"
      aria-valuemin={SIDEBAR_WIDTH.rail}
      aria-valuemax={SIDEBAR_WIDTH.max}
      aria-valuenow={collapsed ? SIDEBAR_WIDTH.rail : width}
      tabIndex={0}
      onPointerEnter={follow}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)}
      // Keeps the drag from selecting the page's text.
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={onKeyDown}
      // 8px to grab, centred on the frame's line, over the line (z-20) and
      // under the company menu (z-30).
      className="group/edge absolute inset-y-[5px] -right-[4px] z-[21] w-[8px] cursor-col-resize touch-none outline-none pointer-coarse:hidden"
    >
      <span
        ref={line}
        aria-hidden="true"
        // Short of the frame's 10px corners. The wait keeps it from flashing as the
        // pointer crosses into the page.
        className={`absolute inset-y-[10px] left-[3px] w-[2px] rounded-full bg-[linear-gradient(to_bottom,transparent,var(--border-selection-controls-rest)_var(--edge-y,50%),transparent)] transition-opacity duration-100 ease-out-strong group-focus-visible/edge:opacity-100 ${
          dragging
            ? 'opacity-100'
            : 'opacity-0 group-hover/edge:opacity-40 group-hover/edge:delay-100'
        }`}
      />
    </div>
  )
}

export { SidebarEdge }
export type { SidebarEdgeProps }
