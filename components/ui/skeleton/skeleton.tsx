interface SkeletonProps {
  /** Size and place it here, e.g. "h-[17px] w-full". */
  className?: string
  /**
   * Not in Figma: a soft highlight sweeps across while loading. Turn it off
   * for a bar that stands for something that never loads, such as a
   * decorative preview. Always off with reduced motion.
   */
  animated?: boolean
}

/**
 * A placeholder bar for content that's loading, as Figma draws it in
 * Side-bar/Item's loading state (skeleton.figma.ts): 4px corners and a fade
 * from bg/gradient/transparent-light to -lighter, left to right.
 *
 * It's hidden from screen readers. Mark the region that's loading with
 * `aria-busy="true"` instead, so it's announced once rather than per bar.
 */
function Skeleton({ className = '', animated = true }: SkeletonProps): React.ReactElement {
  return (
    <span
      aria-hidden="true"
      className={`relative block overflow-hidden rounded-xs-4 bg-linear-to-r from-bg-gradient-transparent-light to-bg-gradient-transparent-lighter ${className}`}
    >
      {animated ? (
        // Not in Figma (SKELETON_SHIMMER): the Chip's loading highlight, a
        // transform-only sweep so it stays smooth while the page is busy.
        <span className="absolute inset-0 animate-shimmer bg-linear-to-r from-transparent via-bg-transparent-light to-transparent motion-reduce:hidden" />
      ) : null}
    </span>
  )
}

export { Skeleton }
export type { SkeletonProps }
