'use client'

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { MaskIcon } from '../icons/mask-icon'

import { FilterSegment, SegmentLabel } from './filter-segment'
import { FilterSelection } from './filter-selection'
import { SORT_SELECTION, type FilterSegmentState, type SortOrder } from './filter.figma'

interface SortSelectionProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Figma's "↕️ Order": the bars-arrow icon points up or down. */
  order?: SortOrder
  /** Figma's "❓With?": the icon and label, a loading bar, or the x (give it an `aria-label`). */
  kind?: 'icon' | 'loading' | 'close'
  /** Figma's "Show-Icon/Avatar". */
  showIcon?: boolean
  /** What's sorted by, Body/S in text/Secondary. */
  children?: ReactNode
  /** Pin Rest, Hover or Open, to show states side by side. */
  state?: FilterSegmentState
  /** Whether the menu is open (Figma's ▼ Open). */
  open?: boolean
  /** Called to open or close the menu. */
  onOpenChange?: (open: boolean) => void
  /** The orders to pick from: a `FloatingInput` 220px wide. */
  menu?: ReactNode
}

/**
 * The sort chip's main part: the order's icon and what's sorted by.
 * Figma: .Subcomponents/Sort-selection (8440:558957), values in
 * SORT_SELECTION. Its Loading and Close are Filter-selection's.
 */
const SortSelection = forwardRef<HTMLButtonElement, SortSelectionProps>(function SortSelection(
  { order = SORT_SELECTION.defaultOrder, kind = 'icon', showIcon = true, children, ...props },
  ref,
) {
  if (kind !== 'icon') return <FilterSelection ref={ref} kind={kind} {...props} />
  return (
    <FilterSegment ref={ref} shape="gap-[4px] rounded-l-sm-6 text-text-secondary" {...props}>
      {showIcon ? (
        <span data-part="visual" className="inline-flex size-[14px] shrink-0 text-text-tertiary">
          <MaskIcon src={`/dashboard/icons/${SORT_SELECTION.icon[order]}.svg`} size={14} />
        </span>
      ) : null}
      {children !== undefined && children !== null ? <SegmentLabel>{children}</SegmentLabel> : null}
    </FilterSegment>
  )
})

export { SortSelection }
export type { SortSelectionProps }
