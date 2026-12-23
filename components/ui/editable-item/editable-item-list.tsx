'use client'

import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'

// Not in Figma: Figma's grip has no drag interaction, so the motion here is
// the code's own. While the pointer is down the row follows it 1:1 (transform
// written straight onto the row, no React render per move); the rows it passes
// slide out of the way; on release it settles into its slot, then the list
// reorders. With `dropIndicator` a blue line also marks the top of the space
// opened for the row.
// Keyboard moves are instant.

/** How far rows slide and the dragged row settles. */
const SLIDE = 'transform 200ms var(--ease-out-strong)'
/** Past the first or last row, the row moves a fifth of the pointer's distance. */
const ELASTIC = 0.2

/** Plain props for the grip; the list listens for its pointer and keys. */
interface ReorderHandleProps {
  'aria-describedby': string
  'data-reorder-handle': ''
  style: CSSProperties
}

interface ReorderState {
  /** The handle's props: spread them onto EditableItem's `handle`, with an `aria-label`. */
  handle: ReorderHandleProps
  /** True while this row is being dragged. */
  dragging: boolean
}

interface EditableItemListProps<T> {
  items: readonly T[]
  /** A stable key per item (not its index), so a moved row keeps its field. */
  getKey: (item: T) => string
  /** Called once a row is dropped in a new place, or moved with ↑ ↓. */
  onMove: (from: number, to: number) => void
  /** Renders a row: usually an EditableItem with `handle={{ ...handle, 'aria-label': … }}`. */
  children: (item: T, index: number, reorder: ReorderState) => ReactNode
  /** Space between rows. Figma's Form blocks use 6px; the application form's question rows 10px. */
  gap?: 6 | 4 | 8 | 10
  /**
   * While dragging, draw a blue line, with a pointer at each end, along the
   * top of the space the rows open for the dragged one.
   */
  dropIndicator?: boolean
  className?: string
}

interface Drag {
  index: number
  target: number
  pointerId: number
  startY: number
  dy: number
  rows: HTMLElement[]
  rects: DOMRect[]
  /** The list's top when the drag began, for placing the drop line. */
  listTop: number
  reduce: boolean
  settling: boolean
  /** Ends the release glide at once (set while it plays). */
  endSettle?: () => void
}

const GAP = { 4: 'gap-[4px]', 6: 'gap-[6px]', 8: 'gap-[8px]', 10: 'gap-[10px]' } as const

/** Where a row whose centre is at `centre` lands, given where the rows sit. */
function slotFor(drag: Drag, centre: number) {
  const mid = (i: number) => drag.rects[i]!.top + drag.rects[i]!.height / 2
  let target = drag.index
  for (let i = drag.index + 1; i < drag.rects.length; i++) if (centre > mid(i)) target = i
  for (let i = drag.index - 1; i >= 0; i--) if (centre < mid(i)) target = i
  return target
}

/** The dragged row's offset in its slot. */
function slotOffset(drag: Drag) {
  const { rects, index, target } = drag
  if (target > index) return rects[target]!.bottom - rects[index]!.bottom
  if (target < index) return rects[target]!.top - rects[index]!.top
  return 0
}

/**
 * A list of options that can be put in order: drag a row by its grip, or
 * focus the grip and press ↑ or ↓. Figma's Form blocks lay the options out
 * this way; the drag itself isn't in Figma.
 */
function EditableItemList<T>({
  items,
  getKey,
  onMove,
  children,
  gap = 6,
  dropIndicator = false,
  className = '',
}: EditableItemListProps<T>) {
  const listRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const hintId = useId()

  const rowElements = () =>
    Array.from(listRef.current?.querySelectorAll<HTMLElement>(':scope > [data-reorder-row]') ?? [])

  function focusHandle(index: number) {
    rowElements()[index]?.querySelector<HTMLElement>('[data-reorder-handle]')?.focus()
  }

  function announce(to: number) {
    setAnnouncement(`Moved to position ${to + 1} of ${items.length}.`)
  }

  /** Puts the drop line in the gap the dragged row would land in, or hides it. */
  function placeLine(current: Drag | null) {
    const line = lineRef.current
    if (!line) return
    if (!current || current.target === current.index) {
      line.style.opacity = '0'
      return
    }
    const { rects, index, target, listTop } = current
    const half = (parseFloat(getComputedStyle(listRef.current!).rowGap) || 0) / 2
    // The open slot's top: moving down, the rows passed shift up and the slot
    // ends where the target row ended; moving up, it starts where the target started.
    const slotTop =
      target > index ? rects[target]!.bottom - rects[index]!.height : rects[target]!.top
    const y = slotTop - half
    line.style.transform = `translateY(${y - listTop}px)`
    line.style.opacity = '1'
  }

  /** Moves the siblings the dragged row has passed out of its way. */
  function shiftSiblings(current: Drag) {
    if (dropIndicator) placeLine(current)
    const { rows, rects, index, target } = current
    const next = rects[index + 1] ?? rects[index - 1]
    const spacing = next ? Math.abs(next.top - rects[index]!.top) - rects[index]!.height : 0
    const shift = rects[index]!.height + spacing
    rows.forEach((row, i) => {
      if (i === index) return
      const offset = index < i && i <= target ? -shift : target <= i && i < index ? shift : 0
      row.style.transform = offset ? `translateY(${offset}px)` : ''
    })
  }

  /** Puts every row back in the flow, after the list has reordered. */
  function finish(current: Drag, commit: boolean) {
    flushSync(() => {
      if (commit && current.target !== current.index) onMove(current.index, current.target)
      setDragging(null)
    })
    for (const row of current.rows) {
      row.style.transition = ''
      row.style.transform = ''
      row.style.zIndex = ''
    }
    placeLine(null)
    drag.current = null
    if (commit && current.target !== current.index) {
      announce(current.target)
      focusHandle(current.target)
    }
  }

  /** Release: the row glides from the pointer into its slot (or back), then the list reorders. */
  function settle(current: Drag, commit: boolean) {
    if (!commit) {
      current.target = current.index
      shiftSiblings(current)
    }
    const offset = slotOffset(current)
    const row = current.rows[current.index]!
    if (current.reduce || Math.abs(offset - current.dy) < 0.5) {
      finish(current, commit)
      return
    }
    current.settling = true
    row.style.transition = SLIDE
    row.style.transform = `translateY(${offset}px)`
    let done = false
    const end = (event?: Event) => {
      // Only the row's own glide: the grip's 50ms colour fade ends inside it too.
      if (done || (event && event.target !== row)) return
      done = true
      row.removeEventListener('transitionend', end)
      finish(current, commit)
    }
    current.endSettle = () => end()
    row.addEventListener('transitionend', end)
    // In case the transition never ends (tab hidden, element moved).
    window.setTimeout(() => end(), 260)
  }

  /**
   * A grab or an arrow key during the release glide doesn't wait for it: the
   * glide ends there and the list reorders. Returns how far `row` then sits
   * from where it was drawn, so a new drag picks it up where it is.
   */
  function endSettle(row?: Element | null) {
    const current = drag.current
    if (!current?.settling) return 0
    const drawnAt = row?.getBoundingClientRect().top
    current.endSettle?.()
    return row && drawnAt !== undefined ? drawnAt - row.getBoundingClientRect().top : 0
  }

  /** The row a pointer or key event on a grip of this list belongs to, and its index. */
  function rowOf(target: EventTarget) {
    const handle = (target as Element).closest?.('[data-reorder-handle]') as HTMLElement | null
    const row = handle?.closest('[data-reorder-row]')
    if (!handle || !row || row.parentElement !== listRef.current) return null
    return { handle, index: rowElements().indexOf(row as HTMLElement) }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const grabbed = rowOf(event.target)
    // One pointer at a time, primary button only. A row still gliding into
    // place can be grabbed again, from where it is.
    if (!grabbed || event.button !== 0 || (drag.current && !drag.current.settling)) return
    const carry = endSettle(grabbed.handle.closest('[data-reorder-row]'))
    const hit = rowOf(event.target)
    if (!hit) return
    const { handle, index } = hit
    // Keeps the text fields from selecting while the pointer moves.
    event.preventDefault()
    handle.focus()
    handle.setPointerCapture?.(event.pointerId)
    const rows = rowElements()
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    drag.current = {
      index,
      target: index,
      pointerId: event.pointerId,
      startY: event.clientY - carry,
      dy: carry,
      rows,
      rects: rows.map((row) => row.getBoundingClientRect()),
      listTop: listRef.current!.getBoundingClientRect().top,
      reduce,
      settling: false,
    }
    rows.forEach((row, i) => {
      row.style.transition = i === index || reduce ? 'none' : SLIDE
    })
    rows[index]!.style.zIndex = '1'
    if (carry) rows[index]!.style.transform = `translateY(${carry}px)`
    setDragging(index)
  }

  /** The drag in progress for this pointer, if it's still following it. */
  function following(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    return current && !current.settling && event.pointerId === current.pointerId ? current : null
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = following(event)
    if (!current) return
    const { rects } = current
    const self = rects[current.index]!
    const min = rects[0]!.top - self.top
    const max = rects[rects.length - 1]!.bottom - self.bottom
    let dy = event.clientY - current.startY
    if (dy < min) dy = min + (dy - min) * ELASTIC
    if (dy > max) dy = max + (dy - max) * ELASTIC
    current.dy = dy
    current.rows[current.index]!.style.transform = `translateY(${dy}px)`
    const target = slotFor(current, self.top + self.height / 2 + dy)
    if (target !== current.target) {
      current.target = target
      shiftSiblings(current)
    }
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const current = following(event)
    if (current) settle(current, true)
  }

  /** Cancelled, or the grip lost the pointer without a pointerup: the row goes back. */
  function onPointerCancel(event: PointerEvent<HTMLDivElement>) {
    const current = following(event)
    if (current) settle(current, false)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!rowOf(event.target)) return
    const current = drag.current
    if (current && !current.settling) {
      // Escape puts a dragged row back.
      if (event.key === 'Escape') {
        event.preventDefault()
        settle(current, false)
      }
      return
    }
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (!step) return
    endSettle()
    // The glide may just have reordered the list.
    const hit = rowOf(event.target)
    if (!hit) return
    const to = hit.index + step
    if (to < 0 || to >= items.length) return
    const { index } = hit
    event.preventDefault()
    flushSync(() => onMove(index, to))
    announce(to)
    focusHandle(to)
  }

  const handle: ReorderHandleProps = {
    'aria-describedby': hintId,
    'data-reorder-handle': '',
    style: { touchAction: 'none' },
  }

  return (
    <>
      <div
        ref={listRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onKeyDown={onKeyDown}
        className={`relative flex flex-col ${GAP[gap]} ${className}`}
      >
        {dropIndicator ? (
          // Out of the flex flow, centred on its own top so translateY lands its middle on the gap.
          // Below the dragged row (z-index 1), so the lifted card covers it.
          <div
            ref={lineRef}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 top-0 z-0 -mt-[4px] flex h-[8px] items-center text-border-blue-accent"
          >
            <span className="size-0 border-y-[4px] border-l-[5px] border-y-transparent border-l-current" />
            <span className="h-[2px] flex-1 bg-current" />
            <span className="size-0 border-y-[4px] border-r-[5px] border-y-transparent border-r-current" />
          </div>
        ) : null}
        {items.map((item, index) => (
          <div key={getKey(item)} data-reorder-row="" className="relative">
            {children(item, index, { handle, dragging: dragging === index })}
          </div>
        ))}
      </div>
      <span id={hintId} hidden>
        Drag, or press the up and down arrow keys, to move it.
      </span>
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </>
  )
}

export { EditableItemList }
export type { EditableItemListProps, ReorderHandleProps, ReorderState }
