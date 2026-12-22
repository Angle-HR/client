'use client'

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { MaskIcon } from '../icons/mask-icon'
import { Skeleton } from '../skeleton/skeleton'

import { FilterSegment, SegmentLabel } from './filter-segment'
import { FILTER_VISUALS, type FilterSegmentState, type FilterSelectionKind } from './filter.figma'

/**
 * Gap and corners per "❓With?" (FILTER_SELECTION_KINDS). The Icon segment
 * starts a chip, so its left corners are rounded 6 (inside the chip's 7);
 * Close ends one, so its right corners are. Written out so Tailwind sees them.
 */
const KIND_SHAPE: Record<FilterSelectionKind, { hoverable: string; still: string }> = {
  avatar: { hoverable: 'gap-[3px]', still: 'gap-[3px]' },
  icon: { hoverable: 'gap-[2px] rounded-l-sm-6', still: 'gap-[2px]' },
  loading: { hoverable: 'gap-[2px]', still: 'gap-[2px]' },
  close: { hoverable: 'gap-[2px] rounded-r-sm-6', still: 'gap-[2px] rounded-r-sm-6' },
}

interface FilterSelectionProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /**
   * Figma's "❓With?". `avatar` holds an avatar or an avatar stack (Figma's
   * Avatar and Multiple Avatar), `icon` a 14px icon, `loading` a bar in place
   * of the content, `close` the x that removes the chip (give it an
   * `aria-label`).
   */
  kind?: FilterSelectionKind
  /**
   * Figma's "Show-Icon/Avatar": the 14px icon (tinted text/Tetiary) or the
   * 14px avatar or avatar stack before the label.
   */
  visual?: ReactNode
  /** The label, Body/S in text/Secondary. */
  children?: ReactNode
  /** Figma's "Hoverable". No: a plain label, as the chip's first segment is. */
  hoverable?: boolean
  /** Pin Rest, Hover or Open, to show states side by side. */
  state?: FilterSegmentState
  /** Whether the menu is open (Figma's ▼ Open). */
  open?: boolean
  /** Called to open or close the menu. */
  onOpenChange?: (open: boolean) => void
  /** The menu shown under the segment while open: a `FloatingInput` 220px wide. */
  menu?: ReactNode
}

/**
 * One part of a filter chip: what's filtered, or the values chosen, or the x.
 * Figma: .Subcomponents/Filter-selection (8290:527645), values in
 * filter.figma.ts.
 */
const FilterSelection = forwardRef<HTMLButtonElement, FilterSelectionProps>(
  function FilterSelection({ kind = 'avatar', visual, children, hoverable = true, ...props }, ref) {
    const shape = hoverable ? KIND_SHAPE[kind].hoverable : KIND_SHAPE[kind].still
    let content: ReactNode
    if (kind === 'loading') {
      content = <Skeleton className="h-[14px] w-[40px]" />
    } else if (kind === 'close') {
      content = (
        <span className="inline-flex size-[12px] shrink-0 text-text-secondary">
          <MaskIcon src={`/dashboard/icons/${FILTER_VISUALS.close.icon}.svg`} size={12} />
        </span>
      )
    } else {
      content = (
        <>
          {visual ? (
            <span
              data-part="visual"
              className={`inline-flex shrink-0 ${kind === 'icon' ? 'size-[14px] text-text-tertiary' : ''}`}
            >
              {visual}
            </span>
          ) : null}
          {children !== undefined && children !== null ? (
            <SegmentLabel className="text-text-secondary">{children}</SegmentLabel>
          ) : null}
        </>
      )
    }
    return (
      <FilterSegment
        ref={ref}
        hoverable={hoverable}
        shape={`${shape} text-text-secondary`}
        fixed={
          kind === 'close' || kind === 'loading' || children === undefined || children === null
        }
        aria-busy={kind === 'loading' ? true : undefined}
        {...props}
      >
        {content}
      </FilterSegment>
    )
  },
)

interface FilterLogicProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** The condition, Body/S in text/Tetiary. Figma's is "by". */
  children?: ReactNode
  /** Not in Figma's Filter-logic: No draws a plain label, where there's only one condition. */
  hoverable?: boolean
  /** Pin Rest, Hover or Open, to show states side by side. */
  state?: FilterSegmentState
  /** Whether the menu is open (Figma's ▼ Open). */
  open?: boolean
  /** Called to open or close the menu. */
  onOpenChange?: (open: boolean) => void
  /** The conditions to pick from: a `FloatingInput` 220px wide. */
  menu?: ReactNode
}

/**
 * The condition between what's filtered and its values ("by", "is not").
 * Figma: .Subcomponents/Filter-logic (8297:528784).
 */
const FilterLogic = forwardRef<HTMLButtonElement, FilterLogicProps>(function FilterLogic(
  { children = 'by', ...props },
  ref,
) {
  return (
    <FilterSegment ref={ref} shape="gap-[2px] text-text-tertiary" {...props}>
      <SegmentLabel>{children}</SegmentLabel>
    </FilterSegment>
  )
})

export { FilterLogic, FilterSelection }
export type { FilterLogicProps, FilterSelectionProps }
