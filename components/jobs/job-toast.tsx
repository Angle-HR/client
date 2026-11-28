'use client'

import { useEffect } from 'react'

import { BannerLarge, BannerSmall, type BannerLargeState } from '@/components/ui'

/**
 * Feedback after an action on jobs. Figma: Banner/small at the top centre for
 * reversible changes ("Job reopened · Undo", 7964:213415), Banner/Large at the
 * bottom right for outcomes that can't be undone ("Jobs permanently deleted",
 * 8941:580588).
 */

interface JobToastState {
  /** Changes on every toast so a repeated message still restarts the timer. */
  id: number
  message: string
  /**
   * `progress` shows a spinner and stays until it is replaced; `error` reports
   * something that was refused; `info` explains why something is not possible yet.
   */
  kind: 'undoable' | 'done' | 'progress' | 'error' | 'info'
  onUndo?: () => void
  /** A second line under the message, for outcomes that need explaining. */
  detail?: string
  /** A follow-up offered under the message, e.g. "Try again". */
  action?: { label: string; onClick: () => void }
}

/** Banner/Large's state for each kind of outcome. */
const LARGE_STATE: Record<Exclude<JobToastState['kind'], 'undoable'>, BannerLargeState> = {
  done: 'success',
  progress: 'loading',
  error: 'error',
  info: 'info',
}

const AUTO_DISMISS_MS = 6000
// Long enough to read the message and reach for its button.
const ACTION_DISMISS_MS = 12000

function JobToast({ toast, onDismiss }: { toast: JobToastState; onDismiss: () => void }) {
  useEffect(() => {
    if (toast.kind === 'progress') return
    const timer = window.setTimeout(onDismiss, toast.action ? ACTION_DISMISS_MS : AUTO_DISMISS_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart per toast, not per render
  }, [toast.id, toast.kind, onDismiss])

  if (toast.kind === 'undoable') {
    return (
      <div role="status" className="absolute top-[9px] left-1/2 z-30 -translate-x-1/2">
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
      </div>
    )
  }

  return (
    <BannerLarge
      state={LARGE_STATE[toast.kind]}
      title={toast.message}
      subText={toast.detail}
      onClose={onDismiss}
      secondaryAction={toast.action}
      className="absolute right-[10px] bottom-[10px] z-30"
    />
  )
}

export { JobToast }
export type { JobToastState }
