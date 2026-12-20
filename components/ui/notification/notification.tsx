import type { HTMLAttributes } from 'react'

type NotificationSize = 'small' | 'medium' | 'large' | 'xlarge'
type NotificationColor = 'red' | 'grey'

interface NotificationProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'color'> {
  /** Renders a numbered pill instead of a bare dot. Figma only defines this at size="xlarge". */
  withText?: boolean
  /** Only applies when withText: just the number, in grey mono, with no pill. */
  plainText?: boolean
  size?: NotificationSize
  /** Figma's default is grey; the code's is red. */
  color?: NotificationColor
  /** 2px of space round the dot. */
  padded?: boolean
  count?: number
  /** Counts above this render as "${max}+". Figma doesn't define a ceiling. */
  max?: number
  /**
   * Not in Figma: the numbered pill isn't drawn for a count of 0 (nothing to
   * flag); set this to show "0" anyway. Plain text always shows its number.
   */
  showZero?: boolean
  className?: string
}

// All values from notification.figma.ts (Figma node 703:47157). Class strings
// are spelled out so Tailwind can see them.
const dotSizeClasses: Record<NotificationSize, string> = {
  small: 'size-[4px]',
  medium: 'size-[5px]',
  large: 'size-[8px]',
  xlarge: 'size-[11px]',
}

// Figma oddity, kept: Grey is filled with a text colour, text/light.
const fillClasses: Record<NotificationColor, string> = {
  red: 'bg-bg-notification',
  grey: 'bg-text-light',
}

// Figma's 0.5px stroke inside, as an inset shadow so it isn't rounded to a
// whole pixel.
const STROKE = 'shadow-[inset_0_0_0_0.5px_var(--color-border-notification)]'

function Notification({
  withText = false,
  plainText = false,
  size = 'medium',
  color = 'red',
  padded = false,
  count,
  max = 99,
  showZero = false,
  className = '',
  ...props
}: NotificationProps) {
  if (withText && !plainText && count === 0 && !showZero) return null
  const displayCount = count !== undefined && count > max ? `${max}+` : count

  // The badge is visual-only — the count/unread state belongs on the host
  // element's aria-label, never announced independently here.
  const badge = withText ? (
    plainText ? (
      <span className="inline-flex font-mono text-caption-m font-medium whitespace-nowrap text-text-secondary">
        <span className="text-trim-cap">{displayCount}</span>
      </span>
    ) : (
      <span
        className={`inline-flex h-[11px] items-center justify-center rounded-sm-7 px-[3px] whitespace-nowrap ${fillClasses[color]} ${STROKE}`}
      >
        <span className="text-trim-cap text-label font-medium text-text-inverted">
          {displayCount}
        </span>
      </span>
    )
  ) : (
    <span
      className={`inline-block shrink-0 rounded-sm-7 ${fillClasses[color]} ${STROKE} ${dotSizeClasses[size]}`}
    />
  )

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 ${padded ? 'p-[2px]' : ''} ${className}`}
      {...props}
    >
      {badge}
    </span>
  )
}

export { Notification }
export type { NotificationColor, NotificationProps, NotificationSize }
