'use client'

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'

import type { CSSProperties, PointerEvent, ReactNode } from 'react'

/**
 * Shows a banner as a toast, moving the way Sonner's toasts do
 * (sonner.emilkowal.ski). Not in Figma, which has no motion for toasts: the
 * user's call (20 Dec) was to use Sonner's settings.
 *
 * - Enter: from its own height off its edge and transparent, over 400ms `ease`
 *   (Sonner's `transition: transform 400ms, opacity 400ms`).
 * - Leave: back out the way it came, and gone from the page after 200ms
 *   (Sonner's TIME_BEFORE_UNMOUNT), so a quick toast after it never waits.
 * - Replaced by a new toast in the same place: the old one sinks 40% and
 *   fades behind it (translate 500ms, opacity 200ms), as a toast behind the
 *   front one does in Sonner.
 * - Swipe: toward its edge to dismiss, a top toast up and a bottom-right one
 *   down or right. It goes past 45px, or at more than 0.11px per ms, and leaves
 *   from where the finger let go over 200ms `ease-out`; short of that it goes
 *   back. Other ways it moves with resistance, 1 / (1.5 + distance / 20).
 * - Reduced motion: it fades in and out without moving.
 *
 * - Stacked (`toasts`): several toasts in one place pile up as Sonner's do.
 *   The newest is in front; up to two more peek out behind it, 14px apart
 *   and 5% smaller each, cut to the front toast's height. Hovering the pile
 *   fans it out, 14px between toasts, and the owner pauses their timers.
 *
 * Every transition starts from where the toast is, so a toast that is still
 * arriving can be dismissed or replaced at once.
 */

/**
 * `top-center` is over the dashboard's own header; `page-top` is the 37px of
 * the account's banners ("Company Account verified" 6094:98311, "Message
 * sent" 6132:42136).
 */
type ToastPosition = 'top-center' | 'page-top' | 'bottom-right'

interface ToastEntry {
  /**
   * A new key brings a new toast in. The same key changes the toast on screen
   * in place, as calling Sonner's `toast()` again with the same `id` does, so
   * a loading toast can turn into its outcome.
   */
  key: string | number
  position: ToastPosition
  content: ReactNode
}

interface ToasterProps {
  /** The toast to show, or null for none. The one before it leaves. */
  toast?: ToastEntry | null
  /**
   * Several toasts at once, oldest first, stacked by position (Sonner's
   * pile). Use instead of `toast`; a toast leaves when it drops out of it.
   */
  toasts?: readonly ToastEntry[]
  /** Swiped away, with the toast's key. It leaves once it is no longer passed in. */
  onDismiss: (key?: ToastEntry['key']) => void
  /** The pile fanned out under the pointer or back: pause the timers while it is out. */
  onExpandedChange?: (expanded: boolean) => void
}

const SWIPE_THRESHOLD = 45
const SWIPE_VELOCITY = 0.11
const TIME_BEFORE_UNMOUNT = 200
/** Sonner's stack: 14px between toasts, 3 shown, each one behind 5% smaller. */
const GAP = 14
const VISIBLE_TOASTS = 3
const SCALE_STEP = 0.05
/**
 * Room the pile's clip leaves round a toast. A clip at its very edge cut the
 * shadow square, which showed as grey corners outside the rounded ones. It is
 * wider than the shadow and the 14px between toasts, which keeps the hover.
 */
const CLIP_ROOM = 32

const PLACE: Record<ToastPosition, string> = {
  'top-center': 'top-[9px] left-1/2 -translate-x-1/2',
  'page-top': 'top-[37px] left-1/2 -translate-x-1/2',
  'bottom-right': 'right-[10px] bottom-[10px]',
}

// Kept whole so Tailwind finds every class.
const FROM_TOP = {
  shown:
    'translate-y-0 opacity-100 duration-400 starting:-translate-y-full starting:opacity-0 motion-reduce:starting:translate-y-0',
  gone: '-translate-y-full opacity-0 duration-400 motion-reduce:translate-y-0',
}
const MOTION: Record<ToastPosition, { shown: string; gone: string }> = {
  'top-center': FROM_TOP,
  'page-top': FROM_TOP,
  'bottom-right': {
    shown:
      'translate-y-0 opacity-100 duration-400 starting:translate-y-full starting:opacity-0 motion-reduce:starting:translate-y-0',
    gone: 'translate-y-full opacity-0 duration-400 motion-reduce:translate-y-0',
  },
}
const SUNK = 'translate-y-[40%] opacity-0 duration-[500ms,200ms] motion-reduce:translate-y-0'

/** The directions a toast can be swiped away in, from where it sits (Sonner's default). */
const SWIPE_OUT: Record<ToastPosition, ('up' | 'down' | 'left' | 'right')[]> = {
  'top-center': ['up'],
  'page-top': ['up'],
  'bottom-right': ['down', 'right'],
}

const dampen = (delta: number) => delta / (1.5 + Math.abs(delta) / 20)

interface Leaving {
  entry: ToastEntry
  /** False when a newer toast took its place: it sinks behind that one. */
  front: boolean
  /** Where it sat in its pile when it started to leave. */
  place?: CSSProperties
}

function ToastItem({
  entry,
  leaving,
  stackStyle,
  behind = false,
  onDismiss,
  onGone,
  onHeight,
  onHover,
}: {
  entry: ToastEntry
  /** Unset while it is the toast on screen. */
  leaving?: Leaving
  /** Its place in a pile, from the Toaster. */
  stackStyle?: CSSProperties
  /** Behind the front toast of a pile that is not fanned out. */
  behind?: boolean
  onDismiss: () => void
  onGone: () => void
  onHeight?: (height: number) => void
  onHover?: (over: boolean) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const reportHeight = useEffectEvent((height: number) => onHeight?.(height))
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    reportHeight(el.offsetHeight)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => reportHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const drag = useRef<{
    x: number
    y: number
    at: number
    axis: 'x' | 'y' | null
    moved: { x: number; y: number }
  } | null>(null)
  const gone = useEffectEvent(onGone)
  const removed = Boolean(leaving)

  useEffect(() => {
    if (!removed) return
    // Let go mid-swipe because it timed out: it fades from where it is.
    if (drag.current && box.current) {
      drag.current = null
      box.current.style.transition = ''
    }
    const timer = window.setTimeout(gone, TIME_BEFORE_UNMOUNT)
    return () => window.clearTimeout(timer)
  }, [removed])

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (removed || event.button !== 0) return
    // Its buttons keep their own clicks.
    if ((event.target as HTMLElement).closest('button, a, input, textarea, select')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      at: Date.now(),
      axis: null,
      moved: { x: 0, y: 0 },
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    const el = box.current
    if (!start || !el) return
    // Selecting the message's text is not a swipe.
    if (window.getSelection()?.toString()) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!start.axis && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
      start.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }
    const allowed = SWIPE_OUT[entry.position]
    const moved = { x: 0, y: 0 }
    if (start.axis === 'y' && (allowed.includes('up') || allowed.includes('down'))) {
      const out = (dy < 0 && allowed.includes('up')) || (dy > 0 && allowed.includes('down'))
      moved.y = out ? dy : dampen(dy)
    } else if (start.axis === 'x' && (allowed.includes('left') || allowed.includes('right'))) {
      const out = (dx < 0 && allowed.includes('left')) || (dx > 0 && allowed.includes('right'))
      moved.x = out ? dx : dampen(dx)
    }
    start.moved = moved
    // While the finger is down the toast is the finger: no transition.
    el.style.transition = 'none'
    el.style.translate = `${moved.x}px ${moved.y}px`
  }

  function onPointerUp() {
    const start = drag.current
    const el = box.current
    drag.current = null
    if (!start || !el) return
    const amount = start.axis === 'x' ? start.moved.x : start.moved.y
    const direction =
      start.axis === 'x' ? (amount > 0 ? 'right' : 'left') : amount > 0 ? 'down' : 'up'
    const velocity = Math.abs(amount) / Math.max(1, Date.now() - start.at)
    const away =
      start.axis !== null &&
      SWIPE_OUT[entry.position].includes(direction) &&
      (Math.abs(amount) >= SWIPE_THRESHOLD || velocity > SWIPE_VELOCITY)
    if (!away) {
      // Back into place with the toast's own transition.
      el.style.transition = ''
      el.style.translate = ''
      return
    }
    const { x, y } = start.moved
    el.style.transition = 'translate 200ms ease-out, opacity 200ms ease-out'
    el.style.translate =
      direction === 'up'
        ? `${x}px calc(${y}px - 100%)`
        : direction === 'down'
          ? `${x}px calc(${y}px + 100%)`
          : direction === 'right'
            ? `calc(${x}px + 100%) ${y}px`
            : `calc(${x}px - 100%) ${y}px`
    el.style.opacity = '0'
    onDismiss()
  }

  const motion = MOTION[entry.position]
  return (
    <div
      // Over the candidate panel and dialogs (z-50), or their Undo is hidden.
      className={`absolute z-60 ${PLACE[entry.position]} ${removed ? 'pointer-events-none' : ''} ${
        stackStyle
          ? // Its place in the pile moves as Sonner's does; the filler keeps the
            // pointer on the pile across the 14px gaps while it is fanned out.
            'transition-[transform,clip-path,opacity] duration-400 ease-[ease] motion-reduce:transition-opacity [&_[data-toast]>*>*]:transition-opacity [&_[data-toast]>*>*]:duration-400 data-behind:[&_[data-toast]>*>*]:opacity-0 after:absolute after:inset-x-0 after:h-[14px] after:content-[""]'
          : ''
      } ${entry.position === 'bottom-right' ? 'after:bottom-full' : 'after:top-full'}`}
      style={stackStyle}
      // Its message fades so only its edge shows, as Sonner hides what is
      // behind the front toast.
      data-behind={behind || undefined}
      onPointerEnter={onHover ? () => onHover(true) : undefined}
      onPointerLeave={onHover ? () => onHover(false) : undefined}
      // A leaving toast is a picture of one: it can't be clicked or read out again.
      inert={removed}
      aria-hidden={removed || undefined}
    >
      <div
        ref={box}
        data-toast={removed ? (leaving?.front ? 'leaving' : 'replaced') : 'shown'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={`touch-none transition-[translate,opacity] ease-[ease] motion-reduce:transition-opacity ${
          !leaving ? motion.shown : leaving.front ? motion.gone : SUNK
        }`}
      >
        {entry.content}
      </div>
    </div>
  )
}

interface Pile {
  heights: ReadonlyMap<ToastEntry['key'], number>
  expanded: boolean
}

/** A toast's place in its pile, newest in front (index 0). */
function placeIn(
  list: readonly ToastEntry[],
  entry: ToastEntry,
  { heights, expanded }: Pile,
): CSSProperties | undefined {
  const pile = list.filter((item) => item.position === entry.position).reverse()
  const index = pile.findIndex((item) => item.key === entry.key)
  if (index < 0) return undefined
  // Bottom piles grow up, top piles down.
  const lift = entry.position === 'bottom-right' ? -1 : 1
  const front = pile[0]
  const frontHeight = (front && heights.get(front.key)) ?? 0
  const height = heights.get(entry.key) ?? frontHeight
  let style: CSSProperties
  // Every state names its clip, so moving to the front eases the cut open
  // rather than jumping (none and inset() can't be interpolated).
  const room = `-${CLIP_ROOM}px`
  const whole = `inset(${room} ${room} ${room} ${room})`
  if (index === 0) {
    style = { zIndex: 60 + pile.length, clipPath: whole }
  } else if (expanded) {
    const offset = pile
      .slice(0, index)
      .reduce((sum, item) => sum + (heights.get(item.key) ?? 0) + GAP, 0)
    style = {
      zIndex: 60 + pile.length - index,
      transform: `translateY(${lift * offset}px)`,
      clipPath: whole,
    }
  } else {
    // Behind the front one: its edge 14px further out per toast, the rest of
    // it cut to the front toast's height so only that edge shows.
    const extra = height - frontHeight
    const cut = Math.max(0, extra)
    style = {
      zIndex: 60 + pile.length - index,
      transform: `translateY(${lift * GAP * index - lift * extra}px) scale(${1 - SCALE_STEP * index})`,
      transformOrigin: lift < 0 ? 'top center' : 'bottom center',
      clipPath:
        lift < 0
          ? `inset(${room} ${room} ${cut}px ${room})`
          : `inset(${cut}px ${room} ${room} ${room})`,
    }
  }
  return index >= VISIBLE_TOASTS ? { ...style, opacity: 0, pointerEvents: 'none' } : style
}

/** Not the newest toast in its place. */
function isBehind(list: readonly ToastEntry[], entry: ToastEntry): boolean {
  const newest = list.filter((item) => item.position === entry.position).at(-1)
  return newest !== undefined && newest.key !== entry.key
}

function Toaster({ toast, toasts, onDismiss, onExpandedChange }: ToasterProps) {
  const stacked = toasts !== undefined
  const input = stacked ? toasts : (toast ?? null)
  const [lastInput, setLastInput] = useState(input)
  const [current, setCurrent] = useState<readonly ToastEntry[]>(
    stacked ? toasts : toast ? [toast] : [],
  )
  const [leaving, setLeaving] = useState<Leaving[]>([])
  const [heights, setHeights] = useState<ReadonlyMap<ToastEntry['key'], number>>(new Map())
  const [hovered, setHovered] = useState(false)
  const shown: readonly ToastEntry[] = stacked ? toasts : toast ? [toast] : []
  // An emptied pile is not fanned out any more.
  const expanded = hovered && shown.length > 0
  const pile: Pile = { heights, expanded }

  // Toasts no longer passed in leave. On its own (`toast`), one replaced by a
  // new toast in the same place sinks behind it; in a pile they all leave by
  // their edge, from where they sat.
  if (input !== lastInput) {
    setLastInput(input)
    const keys = new Set(shown.map((item) => item.key))
    const gone = current.filter((item) => !keys.has(item.key))
    if (gone.length) {
      setLeaving((list) => [
        ...list.filter((item) => !gone.some((g) => g.key === item.entry.key)),
        ...gone.map((entry) => ({
          entry,
          front: stacked || !shown.some((next) => next.position === entry.position),
          place: stacked ? placeIn(current, entry, pile) : undefined,
        })),
      ])
    }
    if (shown.length === 0 && hovered) setHovered(false)
    setCurrent(shown)
  }

  const notify = useEffectEvent((value: boolean) => onExpandedChange?.(value))
  useEffect(() => notify(expanded), [expanded])

  // One keyed list, so a toast that starts leaving keeps its element, and a
  // swipe that dismissed it carries on from where the finger let go.
  const shownKeys = new Set(shown.map((item) => item.key))
  const items = [
    ...leaving.filter((item) => !shownKeys.has(item.entry.key)),
    ...shown.map((entry) => ({ entry, front: true, shown: true as const })),
  ]

  return (
    <>
      {items.map((item) => (
        <ToastItem
          key={item.entry.key}
          entry={item.entry}
          leaving={'shown' in item ? undefined : item}
          stackStyle={
            !stacked ? undefined : 'shown' in item ? placeIn(shown, item.entry, pile) : item.place
          }
          behind={stacked && 'shown' in item && !expanded && isBehind(shown, item.entry)}
          onDismiss={() => onDismiss(item.entry.key)}
          onHeight={
            stacked
              ? (height) =>
                  setHeights((map) =>
                    map.get(item.entry.key) === height
                      ? map
                      : new Map(map).set(item.entry.key, height),
                  )
              : undefined
          }
          onHover={stacked && 'shown' in item ? setHovered : undefined}
          onGone={() =>
            setLeaving((list) => list.filter((other) => other.entry.key !== item.entry.key))
          }
        />
      ))}
    </>
  )
}

export { GAP, SWIPE_THRESHOLD, SWIPE_VELOCITY, TIME_BEFORE_UNMOUNT, Toaster, VISIBLE_TOASTS }
export type { ToastEntry, ToastPosition, ToasterProps }
