import { TextButton } from '../button/text-button'

import { STATUS_TEXT } from './file-upload.figma'

type StatusTextState = 'neutral' | 'error' | 'success'

interface StatusTextProps {
  state?: StatusTextState
  /** 0–100, shown after the label. */
  progress?: number
  onRetry?: () => void
  /** Names the file for screen readers: "Retry upload of Resume.pdf". */
  retryLabel?: string
  className?: string
}

const colourClasses: Record<StatusTextState, string> = {
  neutral: 'text-text-secondary',
  success: 'text-text-secondary',
  error: 'text-text-error',
}

/**
 * Figma's Status text (4925:10630): "Uploading · 42%" in Caption/S trimmed to
 * the cap height, 2px apart. The value is text/primary; on error it's a 10px
 * Text button, underlined on hover.
 */
function StatusText({
  state = 'neutral',
  progress = 0,
  onRetry,
  retryLabel,
  className = '',
}: StatusTextProps) {
  // NaN (an upload of unknown size) reads as 0%, not "NaN%".
  const value = Number.isNaN(progress) ? 0 : Math.min(100, Math.max(0, Math.round(progress)))

  return (
    <span
      className={`inline-flex items-center gap-[2px] text-caption-s text-trim-cap whitespace-nowrap *:text-trim-cap ${className}`}
    >
      <span className={colourClasses[state]}>{STATUS_TEXT[state].label}</span>
      <span aria-hidden="true" className={colourClasses[state]}>
        ·
      </span>
      {state === 'error' ? (
        <TextButton size="xs" underline="hover" onClick={onRetry} aria-label={retryLabel}>
          {STATUS_TEXT.error.retry}
        </TextButton>
      ) : (
        <span className="text-text-primary">{value}%</span>
      )}
    </span>
  )
}

export { StatusText }
export type { StatusTextProps, StatusTextState }
