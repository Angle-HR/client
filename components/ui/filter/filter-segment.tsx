'use client'

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type ButtonHTMLAttributes,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'

import type { FilterSegmentState } from './filter.figma'

/**
 * Every segment: 22px tall, 6px each side, Body/S Regular. Figma's padding
 * top and bottom (4px) is what centres the content in the 22px. No stroke.
 */
const SEGMENT_BASE =
  'flex h-[22px] min-w-0 items-center px-[6px] whitespace-nowrap text-body-s font-normal'

/**
 * Hover and Open are bg/Transparent/light, both instant in Figma. Open is
 * read from aria-expanded, so a segment whose menu the caller opens itself
 * (with `open`) looks open too. Keyboard focus isn't in Figma: the hover fill
 * and a 1px blue inside outline, as tabs have.
 */
const SEGMENT_INTERACTIVE =
  'cursor-pointer hover:bg-bg-transparent-light aria-expanded:bg-bg-transparent-light focus-visible:bg-bg-transparent-light focus-visible:outline-solid focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-bg-selection-controls-selected'

/** A pinned look, for the docs' state grids. */
const SEGMENT_PINNED: Record<FilterSegmentState, string> = {
  rest: '',
  hover: 'bg-bg-transparent-light',
  open: 'bg-bg-transparent-light',
}

/**
 * The menu: Figma puts it 25px below the segment's top (3px under it), level
 * with its left edge. Opening is Smart animate 30ms Ease in, and as the fill
 * doesn't change, only the menu moves: it fades in. Closing is instant.
 */
const MENU_PLACE =
  'absolute top-[25px] left-0 z-20 transition-opacity duration-[30ms] ease-figma-in starting:opacity-0 motion-reduce:transition-none'

interface FilterSegmentProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Figma's "Hoverable". No: a plain label that can't be clicked. */
  hoverable?: boolean
  /** Pin a look, for showing states side by side. Leave it unset in the product. */
  state?: FilterSegmentState
  /** Whether the menu is open. */
  open?: boolean
  /** Called to open or close: on click, and (not in Figma) on Escape, a click outside or focus leaving. */
  onOpenChange?: (open: boolean) => void
  /** Shown under the segment while open, usually a `FloatingInput` 220px wide. */
  menu?: ReactNode
  /** Classes for this kind of segment: gap, corners, text colour. */
  shape: string
  /**
   * Keeps its size when the chip runs out of room (the x, an icon on its
   * own). Segments with a label narrow instead, and the label ends in "…".
   */
  fixed?: boolean
  children?: ReactNode
}

/**
 * One segment of a filter or sort chip. Shared by FilterSelection,
 * FilterLogic and SortSelection.
 */
const FilterSegment = forwardRef<HTMLButtonElement, FilterSegmentProps>(function FilterSegment(
  {
    hoverable = true,
    state,
    open: openProp,
    onOpenChange,
    menu,
    shape,
    fixed = false,
    className = '',
    onClick,
    children,
    ...props
  },
  ref,
) {
  const open = openProp ?? false
  const wrapper = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuBox = useRef<HTMLDivElement>(null)
  // Whether focus should come back to the segment when the menu closes: yes
  // when it was in the menu (a pick, Escape), no after a click elsewhere.
  const restoreFocus = useRef(false)
  useImperativeHandle(ref, () => button.current as HTMLButtonElement)

  const showMenu = open && menu !== undefined && menu !== null

  // Close on Escape or a press outside, while open.
  useEffect(() => {
    if (!showMenu || !onOpenChange) return
    const close = onOpenChange
    function onPointerDown(event: PointerEvent) {
      if (wrapper.current?.contains(event.target as Node)) return
      restoreFocus.current = false
      close(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      restoreFocus.current = true
      close(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [showMenu, onOpenChange])

  // On open, a menu without a search takes focus on its list, so the arrow
  // keys work at once (a search focuses itself).
  useEffect(() => {
    if (!showMenu) return
    const box = menuBox.current
    if (!box || box.querySelector('input[data-floating-search]')) return
    box.querySelector<HTMLElement>('[role="listbox"][tabindex="0"]')?.focus({ preventScroll: true })
  }, [showMenu])

  // On close, give focus back to the segment if it was in the menu.
  useEffect(() => {
    if (showMenu || !restoreFocus.current) return
    restoreFocus.current = false
    button.current?.focus({ preventScroll: true })
  }, [showMenu])

  const classes = `${SEGMENT_BASE} ${shape} ${state ? SEGMENT_PINNED[state] : ''} ${className}`
  // The flex item in the chip: the segment itself, or the wrapper round it.
  const shrink = fixed ? 'shrink-0' : 'min-w-0'

  if (!hoverable) {
    return <span className={`${classes} ${shrink}`}>{children}</span>
  }

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    onClick?.(event)
    if (event.defaultPrevented || !onOpenChange) return
    onOpenChange(!open)
  }

  function trackFocus(event: FocusEvent<HTMLSpanElement>) {
    restoreFocus.current = Boolean(menuBox.current?.contains(event.target as Node))
  }

  // Focus leaving the segment and its menu (Tab) closes the menu.
  function closeOnFocusOut(event: FocusEvent<HTMLSpanElement>) {
    const next = event.relatedTarget as Node | null
    if (!showMenu || !onOpenChange || !next || wrapper.current?.contains(next)) return
    restoreFocus.current = false
    onOpenChange(false)
  }

  // A segment with a menu says whether it's open; one without (the "Created"
  // label, the x) doesn't.
  const expandable = openProp !== undefined || onOpenChange !== undefined || menu !== undefined

  return (
    <span
      ref={wrapper}
      className={`relative flex ${shrink}`}
      onFocus={trackFocus}
      onBlur={closeOnFocusOut}
    >
      <button
        type="button"
        aria-haspopup={menu !== undefined ? 'listbox' : undefined}
        aria-expanded={expandable ? open : undefined}
        {...props}
        ref={button}
        onClick={toggle}
        className={`${classes} ${SEGMENT_INTERACTIVE}`}
      >
        {children}
      </button>
      {showMenu ? (
        <div ref={menuBox} className={MENU_PLACE}>
          {menu}
        </div>
      ) : null}
    </span>
  )
})

/** The label: cap-trimmed, as Figma's text layers are. */
function SegmentLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  // Not in Figma: ends in "…" when the chip runs out of room.
  return <span className={`text-trim-cap truncate-cap ${className}`}>{children}</span>
}

export { FilterSegment, SegmentLabel, SEGMENT_BASE, SEGMENT_INTERACTIVE }
export type { FilterSegmentProps }
