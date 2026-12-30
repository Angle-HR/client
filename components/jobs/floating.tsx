'use client'

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'

import { MENU_ENTER, MENU_ENTER_FADE } from '@/components/ui/shared/menu-motion'
import { useDismiss } from '@/components/ui/shared/use-dismiss'

/**
 * Places a popover: fixed to the viewport and portalled to the body. The jobs
 * page's triggers sit inside scroll containers that would clip an absolutely
 * positioned popover, so every menu and picker on the page goes through this.
 *
 * It draws nothing itself: put the design system's `FloatingInput` inside, so
 * the panel looks as it does in /docs. It closes on Escape, on a press outside,
 * and on resize. The panel's own list takes focus and the arrow keys; for any
 * other content, arrow keys move between its `[role="menuitem"]` or
 * `[role="option"]` elements.
 *
 * It grows out of its trigger as it opens (menu-motion.ts), except from the
 * keyboard, while typing or on a right-click, where it's there at once.
 */

interface AnchorRect {
  top: number
  left: number
  right: number
  bottom: number
}

interface Placement {
  top: number
  left: number
  /**
   * It sits over its trigger, so its bottom edge stays put: a search that
   * shortens the list then doesn't leave it hanging away from the trigger.
   */
  above?: boolean
}

interface FloatingProps {
  anchor: AnchorRect
  /** Given the popover's measured size, where its top-left corner goes. */
  place: (size: { width: number; height: number }) => Placement
  /** Layout only (an absolutely placed flyout, say); the panel inside draws the surface. */
  className?: string
  onClose: () => void
  children: ReactNode
  /** Focus the first item on open. Off for popovers that own a text field. */
  focusFirstItem?: boolean
  /**
   * More parts that count as inside, usually the trigger: a press on it then
   * doesn't close the popover first, so the trigger can toggle it.
   */
  inside?: ReadonlyArray<RefObject<HTMLElement | null>>
  /**
   * Where focus goes when it closes, usually the trigger. Without it focus goes
   * back to whatever had it on open, which is nothing in Safari: it doesn't
   * focus a button on click.
   */
  returnFocus?: () => HTMLElement | null
  /** `fade` for a menu that measures itself on screen to place a side list (MENU_ENTER_FADE). */
  entrance?: 'grow' | 'fade'
}

const NO_REFS: ReadonlyArray<RefObject<HTMLElement | null>> = []
const ITEMS = '[role="menuitem"], [role="option"], [role="menuitemcheckbox"]'
const PANEL_LIST = '[data-floating-panel] [role="listbox"][tabindex="0"]'

/**
 * The items the arrow keys can land on. A disabled button can't take focus,
 * so counting one left the arrows stuck on the item before it.
 */
function focusableItems(root: HTMLElement | null): HTMLElement[] {
  return [...(root?.querySelectorAll<HTMLElement>(ITEMS) ?? [])].filter(
    (item) => !item.matches(':disabled') && item.getAttribute('aria-disabled') !== 'true',
  )
}

function toAnchor(rect: DOMRect): AnchorRect {
  return { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom }
}

/**
 * A menu opened by a right-click (or a two-finger click) on a row: its
 * top-left corner at the pointer, flipped to the pointer's left or above it
 * when it would run off the window, as the system's own context menus do.
 */
function atPointer(
  point: { x: number; y: number },
  size: { width: number; height: number },
): { top: number; left: number } {
  const left = point.x + size.width > window.innerWidth - 8 ? point.x - size.width : point.x
  const top = point.y + size.height > window.innerHeight - 8 ? point.y - size.height : point.y
  return { left: Math.max(8, left), top: Math.max(8, top) }
}

/**
 * Under its trigger, or above it when the window has no room below (the user's
 * call, 30 Dec; Figma only draws it below). Too tall for either, it goes as low
 * as the window allows. 8px is kept clear of the window's edges.
 */
function underOrOver(
  anchor: AnchorRect,
  size: { width: number; height: number },
  { gap = 4, left = anchor.left }: { gap?: number; left?: number } = {},
): Placement {
  const at = clampLeft(left, size.width)
  const below = anchor.bottom + gap
  const above = anchor.top - gap - size.height
  const lowest = window.innerHeight - 8 - size.height
  if (below <= lowest) return { top: below, left: at }
  if (above >= 8) return { top: above, left: at, above: true }
  return { top: Math.max(8, lowest), left: at }
}

/** Keeps a popover's left edge inside the window with an 8px margin. */
function clampLeft(left: number, width: number): number {
  return Math.max(8, Math.min(left, window.innerWidth - width - 8))
}

/**
 * Whether it was opened by pressing something with a pointer. A key, or typing
 * in a field, leaves focus showing on what opened it; a right-click has no
 * trigger, only a point.
 */
function pressedOpen(anchor: AnchorRect): boolean {
  if (typeof document === 'undefined') return false
  const point = anchor.left === anchor.right && anchor.top === anchor.bottom
  return !point && !document.activeElement?.matches(':focus-visible')
}

/** The trigger's middle, or the panel's nearest point to it, from the panel's top-left. */
function originAt(
  anchor: AnchorRect,
  at: { top: number; left: number },
  size: { width: number; height: number },
): string {
  const within = (value: number, max: number) => Math.max(0, Math.min(value, max))
  const x = within((anchor.left + anchor.right) / 2 - at.left, size.width)
  const y = within((anchor.top + anchor.bottom) / 2 - at.top, size.height)
  return `${x}px ${y}px`
}

function Floating({
  anchor,
  place,
  className = '',
  onClose,
  children,
  focusFirstItem = true,
  inside = NO_REFS,
  returnFocus,
  entrance = 'grow',
}: FloatingProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{
    top?: number
    bottom?: number
    left: number
    transformOrigin: string
  } | null>(null)
  // Read once on open: focus moves into the panel right after.
  const [animated] = useState(() => pressedOpen(anchor))

  const placeNow = useEffectEvent(() => {
    const element = ref.current
    if (!element) return
    const size = { width: element.offsetWidth, height: element.offsetHeight }
    const { above, top, left } = place(size)
    setPosition({
      ...(above ? { bottom: window.innerHeight - top - size.height } : { top }),
      left,
      transformOrigin: originAt(anchor, { top, left }, size),
    })
  })

  // Measured before paint so the popover never flashes in the wrong place.
  useLayoutEffect(() => {
    placeNow()
  }, [anchor.top, anchor.left, anchor.right, anchor.bottom])

  // A page of another width (the Filter menu's 266px calendar, say) is placed
  // again before paint, so a right-aligned popover stays right-aligned.
  // Height changes (a search narrowing the list) leave it where it is.
  const placedWidth = useRef<number | null>(null)
  useLayoutEffect(() => {
    const width = ref.current?.offsetWidth ?? null
    if (placedWidth.current !== null && width !== placedWidth.current) placeNow()
    placedWidth.current = width
  })

  // Closing hands focus back to whatever opened the popover, unless the user
  // has already put it somewhere else (by clicking into a field, say).
  const focusTarget = useEffectEvent(() => returnFocus?.() ?? null)
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    return () => {
      if (document.activeElement !== document.body) return
      ;(focusTarget() ?? opener)?.focus({ preventScroll: true })
    }
  }, [])

  // Focus moves in once the popover is placed: while it is still being
  // measured it is hidden, and a hidden element cannot take focus.
  const placed = position !== null
  useEffect(() => {
    if (!placed || !focusFirstItem) return
    // A FloatingInput's list takes focus itself and highlights its rows.
    const list = ref.current?.querySelector<HTMLElement>(PANEL_LIST)
    ;(list ?? focusableItems(ref.current)[0])?.focus({ preventScroll: true })
  }, [placed, focusFirstItem])

  // Escape or a press outside closes it; focus then goes back (above).
  useDismiss(true, { inside: [ref, ...inside], onDismiss: onClose, returnFocus })

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      // A FloatingInput moves its own highlight.
      if (ref.current?.querySelector('[data-floating-panel]')) return
      const items = focusableItems(ref.current)
      if (items.length === 0) return
      const index = items.indexOf(document.activeElement as HTMLElement)
      const next = event.key === 'ArrowDown' ? index + 1 : index - 1
      event.preventDefault()
      items[(next + items.length) % items.length]?.focus()
    }
    document.addEventListener('keydown', handleKeyDown, true)
    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [])

  // A resize would leave it behind its trigger.
  useEffect(() => {
    window.addEventListener('resize', onClose)
    return () => window.removeEventListener('resize', onClose)
  }, [onClose])

  if (typeof document === 'undefined') return null
  const motion = !animated ? '' : entrance === 'fade' ? MENU_ENTER_FADE : MENU_ENTER

  return createPortal(
    <div
      ref={ref}
      style={position ?? { top: 0, left: 0, visibility: 'hidden' }}
      className={`fixed z-50 flex flex-col ${motion} ${className}`}
    >
      {children}
    </div>,
    document.body,
  )
}

interface Point {
  x: number
  y: number
}

/**
 * How long a side list (the Filter's fields, a menu's Change status) stays
 * open while the pointer, on another row, is heading into it. Without that
 * aim the next row's list opens at once.
 */
const FLYOUT_AIM_MS = 300

/**
 * Which side of an open menu a side list (Change status, Move to stage)
 * opens on: in front, to the right, unless the window has no room for it
 * there; then on the left, or wherever there is more room if neither fits
 * (the user's call, 22 Dec). 8px is kept clear of the window's edge.
 */
function sideListSide(
  panel: { left: number; right: number },
  listWidth: number,
  windowWidth = typeof window === 'undefined' ? Infinity : window.innerWidth,
): 'left' | 'right' {
  const roomRight = windowWidth - 8 - panel.right
  const roomLeft = panel.left - 8
  if (roomRight >= listWidth) return 'right'
  if (roomLeft >= listWidth) return 'left'
  return roomRight >= roomLeft ? 'right' : 'left'
}

/**
 * Whether a pointer moving `from` → `to` is heading into `list` (a side list
 * beside the menu), as macOS and Linear menus tell: carried on in a straight
 * line it would reach the list's near edge within its height. Moving straight
 * up or down the menu, or away from the list, is not.
 */
function headingInto(from: Point, to: Point, list: AnchorRect, slack = 8): boolean {
  const edge = list.right <= to.x ? list.right : list.left >= to.x ? list.left : null
  // Already over it, side to side.
  if (edge === null) return true
  const dx = to.x - from.x
  if (dx === 0 || Math.sign(edge - to.x) !== Math.sign(dx)) return false
  const y = to.y + ((edge - to.x) * (to.y - from.y)) / dx
  return y >= list.top - slack && y <= list.bottom + slack
}

/**
 * The pointer's last few positions: the direction from the oldest smooths
 * out a single pointermove that only went straight down.
 */
function usePointerTrail(): (event: { clientX: number; clientY: number }) => {
  from: Point
  to: Point
} {
  const trail = useRef<Point[]>([])
  return useCallback((event) => {
    const to = { x: event.clientX, y: event.clientY }
    trail.current.push(to)
    if (trail.current.length > 4) trail.current.shift()
    return { from: trail.current[0] ?? to, to }
  }, [])
}

export {
  FLYOUT_AIM_MS,
  Floating,
  atPointer,
  clampLeft,
  headingInto,
  sideListSide,
  toAnchor,
  underOrOver,
  usePointerTrail,
}
export type { AnchorRect, FloatingProps, Placement }
