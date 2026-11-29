'use client'

import { forwardRef, type ComponentPropsWithRef } from 'react'

import { TabCounter } from '../tabs/tab-counter'

type SegmentedControlItemState = 'rest' | 'hover'

interface SegmentedControlItemProps extends Omit<ComponentPropsWithRef<'button'>, 'children'> {
  /** The option's name, 12px medium. It never wraps. */
  label: string
  /** Figma's "Show #️⃣ Counter": "· 12" after the label. Omit to hide it. */
  count?: number
  /** The white raised option. `SegmentedControl` sets it from `value`. */
  selected?: boolean
  /** Pins the hover look, for docs. Real hover works without it. */
  state?: SegmentedControlItemState
}

// Figma's general shadow/x-small, with the selected hover's 0.5px inside
// stroke (border/Transparent/medium) drawn as an inset shadow on top: a 0.5px
// border would round to a whole pixel on 1x screens. Written out in full each
// time so Tailwind sees the classes.
const SELECTED_CLASSES = {
  rest: 'shadow-slots-xsmall hover:shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)] focus-visible:shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)]',
  hover:
    'shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)]',
}

/**
 * One option in a `SegmentedControl`. Figma: Inputs/SegmentedControl-items
 * (9863:63447), values in segmented-control.figma.ts.
 *
 * Every change is instant, as in Figma's prototype.
 */
const SegmentedControlItem = forwardRef<HTMLButtonElement, SegmentedControlItemProps>(
  function SegmentedControlItem(
    { label, count, selected = false, state, className = '', ...props },
    ref,
  ) {
    const pinnedHover = state === 'hover'
    const classes = [
      // Figma: 6px top and bottom and 8px each side, plus the 0.5px stroke it
      // counts in the layout, round the 9px cap-height label: 22px tall.
      // 4px corners, 4px gap, hugs its label.
      'relative inline-flex h-[22px] shrink-0 cursor-pointer items-center justify-center gap-[4px] rounded-xs-4 px-[8.5px] whitespace-nowrap outline-none',
      selected
        ? // Figma: bg/secondary, general shadow/x-small, text/primary. Hover
          // adds the 0.5px stroke.
          `bg-bg-secondary text-text-primary ${SELECTED_CLASSES[pinnedHover ? 'hover' : 'rest']}`
        : // Figma: no fill and text/Secondary; hover bg/Transparent/lighter
          // and text/primary.
          pinnedHover
          ? 'bg-bg-transparent-lighter text-text-primary'
          : 'text-text-secondary hover:bg-bg-transparent-lighter hover:text-text-primary focus-visible:bg-bg-transparent-lighter focus-visible:text-text-primary',
      // Not in Figma: keyboard focus shows the hover look plus a 1px blue
      // outline inside, as on tabs and the calendar's lists.
      'focus-visible:outline-solid focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-bg-selection-controls-selected',
      className,
    ]
      .filter(Boolean)
      .join(' ')

    return (
      <button
        ref={ref}
        type="button"
        role="radio"
        aria-checked={selected}
        className={classes}
        {...props}
      >
        <span className="text-trim-cap text-body-xs font-medium">{label}</span>
        {count !== undefined ? <TabCounter count={count} /> : null}
      </button>
    )
  },
)

export { SegmentedControlItem }
export type { SegmentedControlItemProps, SegmentedControlItemState }
