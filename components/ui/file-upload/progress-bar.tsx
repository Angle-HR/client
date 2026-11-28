type ProgressBarState = 'neutral' | 'success' | 'error'

interface ProgressBarProps {
  /** 0–100. */
  progress: number
  state?: ProgressBarState
  className?: string
}

const fillClasses: Record<ProgressBarState, string> = {
  neutral: 'bg-bg-progress-bar-info',
  success: 'bg-bg-progress-bar-success',
  error: 'bg-bg-progress-bar-error',
}

/**
 * Figma's Progress bar (4925:10580): a 2px rounded track with a 0.2px inside
 * stroke, drawn as an inset shadow so it takes no room from the fill.
 */
function ProgressBar({ progress, state = 'neutral', className = '' }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, progress))

  return (
    <div
      aria-hidden="true"
      data-progress-state={state}
      className={`h-[2px] w-full overflow-hidden rounded-full bg-bg-transparent-light shadow-[inset_0_0_0_0.2px_var(--color-border-transparent-lighter)] ${className}`}
    >
      <div
        className={`h-full rounded-full ${fillClasses[state]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

export { ProgressBar }
export type { ProgressBarProps, ProgressBarState }
