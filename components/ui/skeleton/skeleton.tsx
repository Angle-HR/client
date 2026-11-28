interface SkeletonProps {
  /** Size and place it here, e.g. "h-[17px] w-full". */
  className?: string
}

/**
 * A still placeholder bar for content that's loading, as Figma draws it in
 * Side-bar/Item's loading state (skeleton.figma.ts): 4px corners and a fade
 * from bg/gradient/transparent-light to -lighter, left to right.
 *
 * It's hidden from screen readers. Mark the region that's loading with
 * `aria-busy="true"` instead, so it's announced once rather than per bar.
 */
function Skeleton({ className = '' }: SkeletonProps): React.ReactElement {
  return (
    <div
      aria-hidden="true"
      className={`rounded-xs-4 bg-gradient-to-r from-bg-gradient-transparent-light to-bg-gradient-transparent-lighter ${className}`}
    />
  )
}

export { Skeleton }
export type { SkeletonProps }
