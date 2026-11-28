'use client'

import { forwardRef, type ComponentPropsWithRef } from 'react'

import { formatCount } from '../shared/format-count'

type TabItemState = 'rest' | 'hover'

interface TabItemProps extends Omit<ComponentPropsWithRef<'button'>, 'children'> {
  /** The tab's name, 12px medium. Keep it short; it never wraps. */
  label: string
  /**
   * Shown after the label as "· 12". Omit to hide the counter. The separator is
   * U+00B7: the design's U+22C5 is outside the Latin subset Inter is loaded
   * with, so it would fall back to a wider system glyph.
   */
  count?: number
  /** Underlined, label in text/primary. `Tabs` sets it from `value`. */
  selected?: boolean
  /** Pins the hover look, for docs. Real hover works without it. */
  state?: TabItemState
}

/**
 * One tab in a `Tabs` bar. Figma: Tab/.Subcomponents/Tab-item (6774:120348),
 * values in tabs.figma.ts.
 *
 * The selected tab's 1px underline is Figma's bottom stroke, drawn over the
 * item so it doesn't push the label off the centre line. It lands on the
 * bar's hairline, because the item sits on the bar's bottom edge.
 */
const TabItem = forwardRef<HTMLButtonElement, TabItemProps>(function TabItem(
  { label, count, selected = false, state, className = '', ...props },
  ref,
) {
  const pinnedHover = state === 'hover'
  const classes = [
    // Figma: 14px top and bottom round 9px cap-height text = 37px; 12px sides.
    'relative inline-flex h-[37px] shrink-0 cursor-pointer items-center justify-center px-[12px] outline-none',
    // Figma: top corners 10px at rest and selected, 8px on hover. Hover adds
    // bg/Transparent/lighter and turns the label text/primary.
    pinnedHover
      ? 'rounded-t-sm-8 bg-bg-transparent-lighter'
      : 'rounded-t-lg-10 hover:rounded-t-sm-8 hover:bg-bg-transparent-lighter',
    selected || pinnedHover ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary',
    // Figma: an unselected tab's hover fades in over 50ms (Ease in) and out
    // over 50ms (Ease out). A selected tab's hover fades in over 300ms (Ease
    // out) and leaves at once. Selecting is instant (the underline has no
    // transition, and the label is already text/primary on hover).
    selected
      ? 'transition-[background-color,border-radius] duration-0 hover:duration-300 hover:ease-figma-out'
      : 'transition-[background-color,border-radius,color] duration-[50ms] ease-figma-out hover:ease-figma-in',
    // Not in Figma: keyboard focus shows the hover look plus a 1px blue
    // outline, as on the calendar's lists.
    'focus-visible:rounded-t-sm-8 focus-visible:bg-bg-transparent-lighter focus-visible:text-text-primary focus-visible:outline-solid focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-bg-selection-controls-selected',
    // Figma: a 1px bottom stroke inside, border/selection-controls/rest.
    selected &&
      'after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border-selection-controls-rest',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      className={classes}
      {...props}
    >
      {/* Figma: label and counter 3px apart, bottom-aligned, both trimmed to
          cap height, so their baselines line up. */}
      <span className="flex items-end gap-[3px] whitespace-nowrap">
        <span className="text-trim-cap text-body-xs font-medium">{label}</span>
        {count !== undefined ? (
          // Figma: Inter/Caption/M/Regular, dot and number 3px apart, both
          // text/Tetiary in every state.
          <span className="flex items-center gap-[3px] text-caption-m font-normal text-text-tertiary">
            <span aria-hidden="true" className="text-trim-cap">
              ·
            </span>
            <span className="text-trim-cap">{formatCount(count)}</span>
          </span>
        ) : null}
      </span>
    </button>
  )
})

export { TabItem }
export type { TabItemProps, TabItemState }
