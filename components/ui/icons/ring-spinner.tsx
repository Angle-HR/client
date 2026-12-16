import type { ReactNode } from 'react'

/**
 * The "in progress" spinner on the sidebar's verification button.
 *
 * Not in Figma, which draws icon/spinner-dual there (DualSpinner, ten dots):
 * a simpler ring, for a calmer turn. A faint full track
 * (border/Transparent Medium, so the arc still stands out at 14px; the
 * text/Tetiary of Figma's dim dots was too close to the arc) and a quarter
 * arc with round ends in the text colour. It turns once every 1.5s at an even
 * speed (animate-spin-slow).
 */
function RingSpinner({ className = '' }: { className?: string }): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 animate-spin-slow ${className}`}
      data-spinner
    >
      <circle cx="8" cy="8" r="6" strokeWidth="1.75" className="stroke-border-transparent-medium" />
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        pathLength="100"
        strokeDasharray="25 100"
      />
    </svg>
  )
}

export { RingSpinner }
