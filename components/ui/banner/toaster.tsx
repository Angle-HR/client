'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'

import type { PointerEvent, ReactNode } from 'react'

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
  toast: ToastEntry | null
  /** Swiped away. The toast leaves as soon as `toast` is null. */
  onDismiss: () => void
}

const SWIPE_THRESHOLD = 45
const SWIPE_VELOCITY = 0.11
const TIME_BEFORE_UNMOUNT = 200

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
}

function ToastItem({
  entry,
  leaving,
  onDismiss,
  onGone,
}: {
  entry: ToastEntry
  /** Unset while it is the toast on screen. */
  leaving?: Leaving
  onDismiss: () => void
  onGone: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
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
      className={`absolute z-60 ${PLACE[entry.position]} ${removed ? 'pointer-events-none' : ''}`}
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

function Toaster({ toast, onDismiss }: ToasterProps) {
  const [current, setCurrent] = useState(toast)
  const [leaving, setLeaving] = useState<Leaving[]>([])

  // The toast before this one leaves, in front if nothing took its place.
  if (toast !== current) {
    if (current && current.key !== toast?.key) {
      const front = !toast || toast.position !== current.position
      setLeaving((list) => [
        ...list.filter((item) => item.entry.key !== current.key),
        { entry: current, front },
      ])
    }
    setCurrent(toast)
  }

  // One keyed list, so a toast that starts leaving keeps its element, and a
  // swipe that dismissed it carries on from where the finger let go.
  const items = [
    ...leaving.filter((item) => item.entry.key !== toast?.key),
    ...(toast ? [{ entry: toast, front: true, shown: true }] : []),
  ]

  return (
    <>
      {items.map((item) => (
        <ToastItem
          key={item.entry.key}
          entry={item.entry}
          leaving={'shown' in item ? undefined : item}
          onDismiss={onDismiss}
          onGone={() =>
            setLeaving((list) => list.filter((other) => other.entry.key !== item.entry.key))
          }
        />
      ))}
    </>
  )
}

export { SWIPE_THRESHOLD, SWIPE_VELOCITY, TIME_BEFORE_UNMOUNT, Toaster }
export type { ToastEntry, ToastPosition, ToasterProps }
