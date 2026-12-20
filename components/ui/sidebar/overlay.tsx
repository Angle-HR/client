interface OverlayProps {
  onClick?: () => void
  className?: string
}

// Fade timing is the consumer's responsibility (pair with the same
// delayed-unmount pattern used for the panel it accompanies) — this stays a
// simple, documented two-prop component rather than owning its own open state.
function Overlay({ onClick, className = '' }: OverlayProps) {
  return (
    <div
      aria-hidden="true"
      onClick={onClick}
      // Figma's black at 25%; dark mode at 50% (not in Figma, see MODAL_SCRIM).
      className={`fixed inset-0 z-40 bg-[rgba(0,0,0,0.25)] dark:bg-[rgba(0,0,0,0.5)] transition-opacity ${className}`}
    />
  )
}

export { Overlay }
export type { OverlayProps }
