'use client'

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

import { DashboardIcon } from '@/components/dashboard/nav-config'

/**
 * Dragging a card from one board column to another, as Figma's "On drag
 * between grids" (7964:212736) draws it, for the jobs board and the
 * candidates grid:
 *
 * - Rest: the card under the pointer in its Hover state.
 * - On drag: the card leaves its placeholder (State=empty) behind and follows
 *   the pointer 1:1 in its Hover state, solid, under a grabbing hand. The
 *   column under it veils its cards and says how the column is ordered.
 * - When it's done: the card sits in the column where the order puts it, and
 *   the column stays in its Active state until the pointer leaves it.
 *
 * Pointer events, not the browser's drag and drop: its drag picture is see-
 * through and its cursor can't be the grabbing hand. Not in Figma: the card
 * glides from the pointer into its slot (or back, if nothing changed) over
 * 200ms, and the board scrolls by itself near its edges. Touch keeps
 * scrolling the board, as before.
 */

/** How far a press moves before it becomes a drag, so a click stays a click. */
const START_DISTANCE = 4
/**
 * Sideways, the board scrolls by itself once the pointer is this close to its
 * edge, or a quarter of the board's width if that's less.
 */
const EDGE_X = 150
/** Up and down, the page's edge zone stays narrow, so a sideways drag low on the page doesn't scroll it. */
const EDGE_Y = 48
/**
 * px per second at the edge or past it. Slow where the zone starts and
 * faster towards the edge, the same on any display however busy the page is.
 */
const MAX_SPEED = 1500
/** The speed builds up over this long, so a card passing through the zone barely nudges the board. */
const RAMP_MS = 300
/** A frame longer than this counts as this long, so the board doesn't jump after a stall. */
const MAX_FRAME_MS = 50
const SETTLE_MS = 200
/** Frames to wait for a dropped card to reach its new column before gliding. */
const SETTLE_WAIT_FRAMES = 12

interface Lifted {
  id: string
  /** The column it was picked up from. */
  from: string
  /** The card's width, or none when the copy is its own size (a list row's pill). */
  width?: number
  /** `drag` while held; `settle` while it glides into its slot. */
  phase: 'drag' | 'settle'
}

interface Press {
  pointerId: number
  id: string
  from: string
  card: HTMLElement
  startX: number
  startY: number
  /** Where in the card it was grabbed, so the card keeps that point under the pointer. */
  grabX: number
  grabY: number
  x: number
  y: number
  started: boolean
  /** The other column under the pointer, if any. */
  over: string | null
  scrollX: HTMLElement
  scrollY: HTMLElement
  frame: number
  /** The last frame's time, and since when the board has been scrolling by itself. */
  lastTime: number | null
  scrollingSince: number | null
  /** Fractions of a px not scrolled yet: scroll offsets round to whole px. */
  carryX: number
  carryY: number
  stop: () => void
}

/** The nearest box around `el` that scrolls along `axis`, else the page. */
function scrollerFor(el: HTMLElement, axis: 'x' | 'y'): HTMLElement {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node)
    const overflow = axis === 'x' ? style.overflowX : style.overflowY
    const scrolls =
      axis === 'x' ? node.scrollWidth > node.clientWidth : node.scrollHeight > node.clientHeight
    if (scrolls && (overflow === 'auto' || overflow === 'scroll')) return node
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement
}

/** The column under a point. The lifted card lets the pointer through. */
function columnAt(x: number, y: number): string | null {
  for (const el of document.elementsFromPoint?.(x, y) ?? []) {
    const column = el.closest('[data-board-column]')
    if (column) return column.getAttribute('data-board-column')
  }
  return null
}

/**
 * Scroll speed in px/s for a pointer at `pos` in a box from `start` to `end`,
 * with an edge zone up to `edge` wide: none outside the zone, rising with the
 * square of how deep into it the pointer is, and MAX_SPEED at the edge or past it.
 */
function edgeSpeed(pos: number, start: number, end: number, edge: number): number {
  const zone = Math.min(edge, (end - start) / 4)
  if (zone <= 0) return 0
  const depth = (into: number) => MAX_SPEED * Math.min(1, into / zone) ** 2
  if (pos < start + zone) return -depth(start + zone - pos)
  if (pos > end - zone) return depth(pos - (end - zone))
  return 0
}

/** Moves `el` by `px` along `axis`, keeping what doesn't make a whole px for next time. */
function scrollBy(
  el: HTMLElement,
  axis: 'x' | 'y',
  px: number,
  carry: number,
): { moved: boolean; carry: number } {
  const total = carry + px
  const step = Math.trunc(total)
  if (step === 0) return { moved: false, carry: total }
  const before = axis === 'x' ? el.scrollLeft : el.scrollTop
  if (axis === 'x') el.scrollLeft = before + step
  else el.scrollTop = before + step
  const after = axis === 'x' ? el.scrollLeft : el.scrollTop
  // At the end of the scroll there's nothing to carry.
  return after === before ? { moved: false, carry: 0 } : { moved: true, carry: total - step }
}

function visibleBox(el: HTMLElement): { left: number; top: number; right: number; bottom: number } {
  if (el === document.scrollingElement || el === document.documentElement) {
    return { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
  }
  const rect = el.getBoundingClientRect()
  return {
    left: Math.max(rect.left, 0),
    top: Math.max(rect.top, 0),
    right: Math.min(rect.right, window.innerWidth),
    bottom: Math.min(rect.bottom, window.innerHeight),
  }
}

function slotOf(id: string): HTMLElement | null {
  const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id
  return document.querySelector<HTMLElement>(`[data-board-card="${escaped}"]`)
}

interface BoardDragOptions {
  /** A card let go over another column. */
  onDrop: (id: string, column: string) => void
  /**
   * Whether a column can take a card from another. One that can't gives no sign
   * of a drop, and the card glides back.
   */
  canDrop?: (column: string, from: string) => boolean
  /** False when the signed-in person may not move these cards. */
  enabled?: boolean
  /**
   * After the board scrolls itself, in the same frame: for a row that keeps in
   * step with it, such as pinned column titles. A scroll event would come a
   * frame later, and the row would trail the cards.
   */
  onAutoScroll?: () => void
  /**
   * The point in the copy kept under the pointer. Unset, it's where the card
   * was grabbed. A list row's small pill sets one, since the row is far
   * wider than the pill.
   */
  grabAt?: { x: number; y: number }
  /** The copy takes its own width rather than the card's. */
  fitContent?: boolean
}

function useBoardDrag({
  onDrop,
  canDrop,
  enabled = true,
  onAutoScroll,
  grabAt,
  fitContent = false,
}: BoardDragOptions) {
  const [lifted, setLifted] = useState<Lifted | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [landed, setLanded] = useState<string | null>(null)
  const press = useRef<Press | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  const swallowClick = useRef(false)
  // A later drag or settle makes an earlier settle's end a no-op.
  const settleRun = useRef(0)
  const dropRef = useRef(onDrop)
  const canDropRef = useRef(canDrop)
  const autoScrollRef = useRef(onAutoScroll)
  useEffect(() => {
    dropRef.current = onDrop
    canDropRef.current = canDrop
    autoScrollRef.current = onAutoScroll
  })

  function place(p: Press): void {
    const el = layer.current
    if (!el) return
    el.style.transition = ''
    el.style.transform = `translate3d(${p.x - p.grabX}px, ${p.y - p.grabY}px, 0)`
  }

  function hitTest(p: Press): void {
    const column = columnAt(p.x, p.y)
    const takes =
      column !== null && column !== p.from && (canDropRef.current?.(column, p.from) ?? true)
    const target = takes ? column : null
    if (target !== p.over) {
      p.over = target
      setOver(target)
    }
  }

  function tick(time: number): void {
    const p = press.current
    if (!p?.started) return
    const ms = p.lastTime === null ? 0 : Math.min(time - p.lastTime, MAX_FRAME_MS)
    p.lastTime = time
    const boxX = visibleBox(p.scrollX)
    const boxY = visibleBox(p.scrollY)
    const vx = edgeSpeed(p.x, boxX.left, boxX.right, EDGE_X)
    const vy = edgeSpeed(p.y, boxY.top, boxY.bottom, EDGE_Y)
    if (vx === 0 && vy === 0) {
      p.scrollingSince = null
      p.carryX = 0
      p.carryY = 0
    } else {
      p.scrollingSince ??= time
      const ramp = Math.min(1, (time - p.scrollingSince) / RAMP_MS)
      const x = scrollBy(p.scrollX, 'x', (vx * ramp * ms) / 1000, p.carryX)
      const y = scrollBy(p.scrollY, 'y', (vy * ramp * ms) / 1000, p.carryY)
      p.carryX = x.carry
      p.carryY = y.carry
      if (x.moved || y.moved) {
        autoScrollRef.current?.()
        hitTest(p)
      }
    }
    p.frame = requestAnimationFrame(tick)
  }

  function start(p: Press): void {
    p.started = true
    settleRun.current += 1
    swallowClick.current = true
    window.getSelection()?.removeAllRanges()
    p.scrollX = scrollerFor(p.card, 'x')
    p.scrollY = scrollerFor(p.card, 'y')
    setLanded(null)
    setLifted({
      id: p.id,
      from: p.from,
      width: fitContent ? undefined : p.card.getBoundingClientRect().width,
      phase: 'drag',
    })
    p.frame = requestAnimationFrame(tick)
  }

  function settle(id: string, target: string | null): void {
    const run = (settleRun.current += 1)
    const end = () => {
      if (settleRun.current === run) setLifted(null)
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    // Frames stall in a background tab; the copy goes regardless.
    window.setTimeout(end, SETTLE_MS + 500)
    let frames = 0
    const glide = () => {
      if (settleRun.current !== run) return
      const slot = slotOf(id)
      const column = slot?.closest('[data-board-column]')?.getAttribute('data-board-column')
      // A moved card reaches its new column a moment after the drop.
      if (target && column !== target && frames < SETTLE_WAIT_FRAMES) {
        frames += 1
        requestAnimationFrame(glide)
        return
      }
      const el = layer.current
      if (!el || !slot || reduce) {
        end()
        return
      }
      const rect = slot.getBoundingClientRect()
      el.style.transition = `transform ${SETTLE_MS}ms var(--ease-out-strong)`
      el.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`
      // Only the card's own glide: colours fading inside it end there too.
      el.addEventListener('transitionend', (event) => {
        if (event.target === el) end()
      })
      window.setTimeout(end, SETTLE_MS + 50)
    }
    requestAnimationFrame(glide)
  }

  function finish(drop: boolean): void {
    const p = press.current
    if (!p) return
    p.stop()
    cancelAnimationFrame(p.frame)
    press.current = null
    if (!p.started) return
    const target = drop ? p.over : null
    setOver(null)
    setLifted((current) => (current ? { ...current, phase: 'settle' } : current))
    if (target) {
      setLanded(target)
      dropRef.current(p.id, target)
    }
    // The click that follows the release isn't a click on the card.
    window.setTimeout(() => {
      swallowClick.current = false
    }, 0)
    settle(p.id, target)
  }

  // A drag in progress when the board goes away ends with it.
  useEffect(
    () => () => {
      press.current?.stop()
      if (press.current) cancelAnimationFrame(press.current.frame)
      press.current = null
    },
    [],
  )

  useLayoutEffect(() => {
    if (lifted?.phase === 'drag' && press.current?.started) place(press.current)
  }, [lifted])

  function onPointerDown(event: PointerEvent<HTMLElement>, id: string, from: string): void {
    if (!enabled || event.button !== 0 || event.pointerType === 'touch' || press.current) return
    // Links and form controls inside the card keep their own presses, and so
    // do popups it opened (a menu, the Managed by list): they are portalled
    // out of the card, but React still bubbles their presses up to it.
    if (!event.currentTarget.contains(event.target as Node)) return
    if ((event.target as Element).closest('a, input, label, textarea, select')) return
    const card = event.currentTarget
    const rect = card.getBoundingClientRect()
    const move = (e: globalThis.PointerEvent) => {
      const p = press.current
      if (!p || e.pointerId !== p.pointerId) return
      p.x = e.clientX
      p.y = e.clientY
      if (!p.started) {
        if (Math.hypot(p.x - p.startX, p.y - p.startY) < START_DISTANCE) return
        start(p)
      }
      place(p)
      hitTest(p)
    }
    const up = (e: globalThis.PointerEvent) => {
      if (e.pointerId === press.current?.pointerId) finish(true)
    }
    const cancel = (e: globalThis.PointerEvent) => {
      if (e.pointerId === press.current?.pointerId) finish(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && press.current?.started) {
        e.preventDefault()
        finish(false)
      }
    }
    const blur = () => finish(false)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', blur)
    press.current = {
      pointerId: event.pointerId,
      id,
      from,
      card,
      startX: event.clientX,
      startY: event.clientY,
      grabX: grabAt ? grabAt.x : event.clientX - rect.left,
      grabY: grabAt ? grabAt.y : event.clientY - rect.top,
      x: event.clientX,
      y: event.clientY,
      started: false,
      over: null,
      scrollX: card,
      scrollY: card,
      frame: 0,
      lastTime: null,
      scrollingSince: null,
      carryX: 0,
      carryY: 0,
      stop: () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', cancel)
        window.removeEventListener('keydown', key, true)
        window.removeEventListener('blur', blur)
      },
    }
  }

  /** Spread on a card that can be picked up from column `from`. */
  function cardProps(id: string, from: string) {
    return {
      'data-board-card': id,
      onPointerDown: (event: PointerEvent<HTMLElement>) => onPointerDown(event, id, from),
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (!swallowClick.current) return
        event.stopPropagation()
        event.preventDefault()
      },
      // A picture or link inside the card mustn't start the browser's own drag.
      onDragStart: (event: DragEvent<HTMLElement>) => event.preventDefault(),
    }
  }

  /** Spread on every part of a column that takes a drop (its title too, if apart). */
  function columnProps(column: string) {
    return {
      'data-board-column': column,
      onPointerLeave: (event: PointerEvent<HTMLElement>) => {
        const next = (event.relatedTarget as Element | null)?.closest?.('[data-board-column]')
        if (next?.getAttribute('data-board-column') === column) return
        setLanded((current) => (current === column ? null : current))
      },
    }
  }

  /**
   * The lifted card, over everything. While it is held, a clear sheet under
   * it shows the grabbing hand everywhere and passes the wheel to the board.
   */
  function renderLayer(card: ReactNode): ReactNode {
    if (!lifted || typeof document === 'undefined') return null
    return createPortal(
      <>
        {lifted.phase === 'drag' ? (
          <div
            aria-hidden="true"
            data-board-shield=""
            className="fixed inset-0 z-[60] cursor-grabbing"
            onWheel={(event) => {
              const p = press.current
              if (!p) return
              p.scrollX.scrollLeft += event.deltaX
              p.scrollY.scrollTop += event.deltaY
              hitTest(p)
            }}
          />
        ) : null}
        <div
          ref={layer}
          aria-hidden="true"
          data-board-lifted=""
          className={`pointer-events-none fixed top-0 left-0 z-[61] will-change-transform ${lifted.width === undefined ? 'w-max' : ''}`}
          style={lifted.width === undefined ? undefined : { width: lifted.width }}
        >
          {card}
        </div>
      </>,
      document.body,
    )
  }

  return {
    /** The card held or gliding into place: its slot shows the placeholder. */
    liftedId: lifted?.id ?? null,
    /** The other column under the held card. */
    over,
    /** The column that took the last drop, until the pointer leaves it. */
    landed,
    cardProps,
    columnProps,
    renderLayer,
  }
}

interface BoardDropOverlayProps {
  /** How the column is ordered, so where the card will land: Figma's label. */
  label: string
  /**
   * The part of the screen the column shows in (viewport y), when the
   * column's own scroll box isn't the one that scrolls it up and down. The
   * candidates grid's columns sit in a sideways scroller inside the page's
   * scroll area, under pinned titles, so a sticky label would stay put.
   */
  band?: () => { top: number; bottom: number }
}

/**
 * Figma's drop veil (Rectangle 3467647 and Frame 2087327831): the column's
 * cards under bg/Transparent/inverted-strong, a 1px inside stroke in
 * border/Transparent/medium dashed 4/4, 10px corners, and the label centred
 * on it. Not in Figma: in a column taller than the board, the label stays
 * 24px inside the visible part (56px under the top, below the pinned header);
 * with a `band`, it is centred in the part of the column on screen.
 */
function BoardDropOverlay({ label, band }: BoardDropOverlayProps) {
  const veil = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const readBand = useEffectEvent(() => band?.())
  const banded = band !== undefined

  // Placed before paint when the veil appears, and again on every scroll
  // (the page's, or a held card scrolling it) and resize.
  useLayoutEffect(() => {
    if (!banded) return
    function place() {
      const box = veil.current
      const line = row.current
      const visible = readBand()
      if (!box || !line || !visible) return
      const rect = box.getBoundingClientRect()
      const from = Math.max(rect.top, visible.top)
      const to = Math.min(rect.bottom, visible.bottom)
      const height = line.offsetHeight
      const y = (from + to) / 2 - rect.top - height / 2
      line.style.transform = `translateY(${Math.max(0, Math.min(y, rect.height - height))}px)`
    }
    place()
    document.addEventListener('scroll', place, { capture: true, passive: true })
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('scroll', place, { capture: true })
      window.removeEventListener('resize', place)
    }
  }, [banded])

  const chip = (
    <span
      className={`${banded ? '' : 'sticky top-[56px] bottom-[24px] '}inline-flex items-center gap-[2px] rounded-sm-5 bg-bg-secondary p-[6px] text-body-xs leading-none font-medium-550 text-text-primary`}
    >
      <DashboardIcon name="arrows-up-down-solid" size={12} />
      {label}
    </span>
  )

  return (
    <div
      ref={veil}
      className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg-10 bg-bg-transparent-inverted-strong"
    >
      {/* An inside stroke: the rect's edge is the box's, and the box clips
          the outer half of the 2px line. */}
      <svg aria-hidden="true" className="absolute inset-0 size-full overflow-hidden">
        <rect
          width="100%"
          height="100%"
          rx={10}
          fill="none"
          className="stroke-border-transparent-medium"
          strokeWidth={2}
          strokeDasharray="4 4"
        />
      </svg>
      {banded ? (
        <div
          ref={row}
          data-board-drop-label
          className="absolute inset-x-0 top-0 flex justify-center"
        >
          {chip}
        </div>
      ) : (
        chip
      )}
    </div>
  )
}

export { BoardDropOverlay, useBoardDrag }
export type { BoardDragOptions }
