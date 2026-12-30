'use client'

import { useEffect, useRef, useState } from 'react'

import { BannerLarge, BannerSmall, Toaster, type BannerLargeState } from '@/components/ui'

/**
 * Feedback after an action on jobs. Figma: Banner/small at the top centre for
 * reversible changes ("Job reopened · Undo", 7964:213415), Banner/Large at the
 * bottom right for outcomes ("Jobs permanently deleted", 8941:580588), with an
 * Undo beside its close button when it can be taken back ("Sofia → Interview",
 * 11311:249927). They come and go with Sonner's motion (the Toaster), and
 * several in a row pile up as Sonner's do instead of replacing each other
 * (the user's call, 29 Dec): each keeps its own timer, paused while the pile
 * is fanned out under the pointer.
 */

interface JobToastState {
  /** Changes on every toast so a repeated message still restarts the timer. */
  id: number
  message: string
  /**
   * `progress` shows a spinner and stays until it is replaced; `error` reports
   * something that failed; `warning` something that was refused on purpose
   * ("1 template can't be deleted", 8941:575583); `info` explains why
   * something is not possible yet.
   */
  kind: 'undoable' | 'done' | 'progress' | 'error' | 'warning' | 'info'
  /** The Undo: Banner/small's button, or Banner/Large's beside the close button. */
  onUndo?: () => void
  /** A second line under the message, for outcomes that need explaining. */
  detail?: string
  /** A follow-up offered under the message, e.g. "Try again". */
  action?: { label: string; onClick: () => void }
  /**
   * The primary button beside it ("Calendar access wasn't granted" · Undo ·
   * Try again, 11311:249833).
   */
  primaryAction?: { label: string; onClick: () => void }
}

/** Banner/Large's state for each kind of outcome. */
const LARGE_STATE: Record<Exclude<JobToastState['kind'], 'undoable'>, BannerLargeState> = {
  done: 'success',
  progress: 'loading',
  error: 'error',
  warning: 'warning',
  info: 'info',
}

const AUTO_DISMISS_MS = 6000
// Long enough to read the message and reach for its button.
const ACTION_DISMISS_MS = 12000

interface Stacked {
  /** The Toaster's key: kept when a progress toast turns into its outcome. */
  key: number
  toast: JobToastState
}

const timeFor = (toast: JobToastState) =>
  toast.action || toast.primaryAction ? ACTION_DISMISS_MS : AUTO_DISMISS_MS

/**
 * `toast` is the newest one: a new `id` adds it to the pile, null takes it
 * off. `onDismiss` is called when that newest toast closes by itself.
 */
function JobToast({ toast, onDismiss }: { toast: JobToastState | null; onDismiss: () => void }) {
  const [stack, setStack] = useState<Stacked[]>(() => (toast ? [{ key: toast.id, toast }] : []))
  const [seen, setSeen] = useState<JobToastState | null>(toast)
  const [hovered, setHovered] = useState(false)
  // Hidden tab: the timers wait, so a toast isn't gone before it's been seen
  // (Sonner does the same).
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const update = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  const paused = hovered || hidden
  // Time each toast has left, kept across pauses.
  const left = useRef(new Map<number, number>())

  if (toast !== seen) {
    setSeen(toast)
    if (toast && toast.id !== seen?.id) {
      setStack((list) => {
        // A progress toast turns into its outcome where it is ("Exporting
        // selection" then "Selection exported"), as Sonner's loading toasts do.
        const last = list.at(-1)
        if (last && last.toast.kind === 'progress' && toast.kind !== 'undoable') {
          return [...list.slice(0, -1), { key: last.key, toast }]
        }
        return [...list, { key: toast.id, toast }]
      })
    } else if (toast) {
      setStack((list) =>
        list.map((item) => (item.toast.id === toast.id ? { ...item, toast } : item)),
      )
    } else if (seen) {
      setStack((list) => list.filter((item) => item.toast.id !== seen.id))
    }
  }

  function close(id: number) {
    left.current.delete(id)
    setStack((list) => list.filter((item) => item.toast.id !== id))
    if (toast?.id === id) onDismiss()
  }
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })

  useEffect(() => {
    if (paused) return
    const stops = stack
      .filter((item) => item.toast.kind !== 'progress')
      .map(({ toast: item }) => {
        const ms = left.current.get(item.id) ?? timeFor(item)
        const started = Date.now()
        const timer = window.setTimeout(() => closeRef.current(item.id), ms)
        return () => {
          window.clearTimeout(timer)
          left.current.set(item.id, Math.max(0, ms - (Date.now() - started)))
        }
      })
    return () => stops.forEach((stop) => stop())
  }, [stack, paused])

  const content = (item: JobToastState) => {
    const dismiss = () => close(item.id)
    return item.kind === 'undoable' ? (
      <BannerSmall
        state="info"
        // Without an Undo the banner keeps its close button (ATS: "Liam Disqualified").
        showCloseButton={!item.onUndo}
        onClose={dismiss}
        withButton={Boolean(item.onUndo)}
        onUndo={() => {
          item.onUndo?.()
          dismiss()
        }}
      >
        {item.message}
      </BannerSmall>
    ) : (
      <BannerLarge
        state={LARGE_STATE[item.kind]}
        title={item.message}
        subText={item.detail}
        onClose={dismiss}
        // Banner/Large's Undo beside the close button ("Sofia → Interview", 11311:249927).
        topAction={
          item.onUndo
            ? {
                label: 'Undo',
                onClick: () => {
                  item.onUndo?.()
                  dismiss()
                },
              }
            : undefined
        }
        // Its buttons close the toast first, as Sonner's do, so one that shows a
        // new toast keeps it.
        secondaryAction={
          item.action
            ? {
                label: item.action.label,
                onClick: () => {
                  dismiss()
                  item.action?.onClick()
                },
              }
            : undefined
        }
        primaryAction={
          item.primaryAction
            ? {
                label: item.primaryAction.label,
                onClick: () => {
                  dismiss()
                  item.primaryAction?.onClick()
                },
              }
            : undefined
        }
      />
    )
  }

  return (
    <Toaster
      toasts={stack.map(({ key, toast: item }) => ({
        key,
        position: item.kind === 'undoable' ? 'top-center' : 'bottom-right',
        content: content(item),
      }))}
      onDismiss={(key) => {
        const item = stack.find((entry) => entry.key === key)
        if (item) close(item.toast.id)
      }}
      onExpandedChange={setHovered}
    />
  )
}

export { JobToast }
export type { JobToastState }
