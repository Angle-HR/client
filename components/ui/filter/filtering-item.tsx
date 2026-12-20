'use client'

import { Children, Fragment, isValidElement, type HTMLAttributes, type ReactNode } from 'react'

import { Divider } from '../notification/divider'

import { FilterSelection } from './filter-selection'

/**
 * Figma's chip: 24px tall, 7px corners, bg/secondary and a 1px inside stroke
 * in border/light. The stroke sits in Figma's 1px padding, so here it's the
 * border and there's no padding. No gap, and no clip, so menus show below.
 * Not in Figma: a chip never grows past its container; its labels narrow and
 * end in "…" instead, and the remove button stays.
 */
const CHIP =
  'flex h-[24px] w-fit max-w-full shrink-0 items-stretch rounded-sm-7 border border-border-light bg-bg-secondary'

interface ChipFrameProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
  onRemove?: () => void
  removeLabel: string
}

/**
 * The segments with Figma's Divider between each pair: 1px, border/notification,
 * turned upright, 22px tall.
 */
/** The parts, with fragments opened up so each part gets its own divider. */
function parts(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? parts(child.props.children)
      : [child],
  )
}

function ChipFrame({ children, onRemove, removeLabel, className = '', ...props }: ChipFrameProps) {
  const segments = parts(children)
  if (onRemove) {
    segments.push(
      <FilterSelection key="remove" kind="close" aria-label={removeLabel} onClick={onRemove} />,
    )
  }
  return (
    <div role="group" {...props} className={`${CHIP} ${className}`}>
      {segments.map((segment, index) => (
        <Fragment key={index}>
          {index > 0 ? <Divider orientation="vertical" /> : null}
          {segment}
        </Fragment>
      ))}
    </div>
  )
}

interface FilteringItemProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * The segments, left to right: a `FilterSelection` with `hoverable={false}`
   * and an icon for what's filtered, a `FilterLogic`, and a `FilterSelection`
   * with the values. Dividers go between them.
   */
  children?: ReactNode
  /**
   * Figma's "Removable": adds the x at the end, which calls this. Without it,
   * the values segment ends the chip with square corners, as in Figma.
   */
  onRemove?: () => void
  /** The x's accessible name. */
  removeLabel?: string
}

/**
 * A filter, shown as a chip: "Created · by · Alice and 99 others · ×".
 * Figma: Input/Filtering-item 🧲 (8313:531908), values in FILTER_ITEM.
 * Name it with `aria-label`; it's a group.
 */
function FilteringItem({ removeLabel = 'Remove filter', ...props }: FilteringItemProps) {
  return <ChipFrame removeLabel={removeLabel} {...props} />
}

interface SortItemProps extends HTMLAttributes<HTMLDivElement> {
  /** A `SortSelection`. */
  children?: ReactNode
  /** The x at the end, which Figma's sort chip always has. */
  onRemove: () => void
  /** The x's accessible name. */
  removeLabel?: string
}

/**
 * The sort, shown as a chip: "⇅ Total Applicant · ×".
 * Figma: Input/Sort-item ✂️ (8440:559552). Name it with `aria-label`.
 */
function SortItem({ removeLabel = 'Remove sort', ...props }: SortItemProps) {
  return <ChipFrame removeLabel={removeLabel} {...props} />
}

export { FilteringItem, SortItem }
export type { FilteringItemProps, SortItemProps }
