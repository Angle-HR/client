'use client'

import { useEffect, useState } from 'react'

import { BannerLarge, BannerSmall, Toaster, type BannerLargeState } from '@/components/ui'

/**
 * Feedback after an action on jobs. Figma: Banner/small at the top centre for
 * reversible changes ("Job reopened · Undo", 7964:213415), Banner/Large at the
 * bottom right for outcomes ("Jobs permanently deleted", 8941:580588), with an
 * Undo beside its close button when it can be taken back ("Sofia → Interview",
 * 11311:249927). They come and go with Sonner's motion (the Toaster).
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

function JobToast({ toast, onDismiss }: { toast: JobToastState | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!toast || toast.kind === 'progress') return
    const timer = window.setTimeout(
      onDismiss,
      toast.action || toast.primaryAction ? ACTION_DISMISS_MS : AUTO_DISMISS_MS,
    )
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart per toast, not per render
  }, [toast?.id, toast?.kind, onDismiss])

  // A progress toast turns into its outcome where it is ("Exporting selection"
  // then "Selection exported"), as Sonner's loading toasts do, instead of
  // leaving and coming back.
  const [slot, setSlot] = useState({ id: toast?.id, key: toast?.id, kind: toast?.kind })
  if (toast && toast.id !== slot.id) {
    const continues = slot.kind === 'progress' && toast.kind !== 'undoable'
    setSlot({ id: toast.id, key: continues ? slot.key : toast.id, kind: toast.kind })
  }
  const key = toast && toast.id === slot.id ? slot.key : toast?.id

  if (!toast || key === undefined) return <Toaster toast={null} onDismiss={onDismiss} />

  const content =
    toast.kind === 'undoable' ? (
      <BannerSmall
        state="info"
        // Without an Undo the banner keeps its close button (ATS: "Liam Disqualified").
        showCloseButton={!toast.onUndo}
        onClose={onDismiss}
        withButton={Boolean(toast.onUndo)}
        onUndo={() => {
          toast.onUndo?.()
          onDismiss()
        }}
      >
        {toast.message}
      </BannerSmall>
    ) : (
      <BannerLarge
        state={LARGE_STATE[toast.kind]}
        title={toast.message}
        subText={toast.detail}
        onClose={onDismiss}
        // Banner/Large's Undo beside the close button ("Sofia → Interview", 11311:249927).
        topAction={
          toast.onUndo
            ? {
                label: 'Undo',
                onClick: () => {
                  toast.onUndo?.()
                  onDismiss()
                },
              }
            : undefined
        }
        // Its buttons close the toast first, as Sonner's do, so one that shows a
        // new toast keeps it.
        secondaryAction={
          toast.action
            ? {
                label: toast.action.label,
                onClick: () => {
                  onDismiss()
                  toast.action?.onClick()
                },
              }
            : undefined
        }
        primaryAction={
          toast.primaryAction
            ? {
                label: toast.primaryAction.label,
                onClick: () => {
                  onDismiss()
                  toast.primaryAction?.onClick()
                },
              }
            : undefined
        }
      />
    )

  return (
    <Toaster
      toast={{
        key,
        position: toast.kind === 'undoable' ? 'top-center' : 'bottom-right',
        content,
      }}
      onDismiss={onDismiss}
    />
  )
}

export { JobToast }
export type { JobToastState }
