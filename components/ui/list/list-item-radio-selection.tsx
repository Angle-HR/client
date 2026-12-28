'use client'

import { InformationCircle } from '../icons'
import { RadioButton } from '../selection-controls/radio-button'

import type { MouseEvent, ReactNode } from 'react'

type ListItemRadioLayout = 'inline' | 'top'
type ListItemRadioState = 'rest' | 'hover'

interface ListItemRadioSelectionProps {
  /** The small line (Body/xS, text/Secondary). */
  label?: string
  /** The main line (Body/S Medium, text/primary). */
  value: string
  /** Figma "Type": `inline` puts the small label first (default), `top` puts the value first. */
  layout?: ListItemRadioLayout
  selected?: boolean
  disabled?: boolean
  /** A 12px information icon on the first line. Not in Figma. */
  infoIcon?: boolean
  /**
   * A 12px icon 2px after the first line's text: the label when `inline`, the
   * value when `top`. Figma's "show check mark" goes here (see
   * `ListItemLocation`).
   */
  labelIcon?: ReactNode
  /** Pins the hover look (for docs and tests). */
  state?: ListItemRadioState
  onSelect?: (value: string) => void
  /** Shared by the rows of one group so arrow keys move between them. */
  name?: string
  className?: string
}

/**
 * A two-line radio row (small label line + larger value line) for "pick one
 * of these suggested values" flows like address confirmation. Figma: 🖱️ List
 * Item/ Radio selection 🔘 (2906:32286). ListItemLocation is the same row
 * under its older name.
 */
function ListItemRadioSelection({
  label,
  value,
  layout = 'inline',
  selected = false,
  disabled = false,
  infoIcon = false,
  labelIcon,
  state = 'rest',
  onSelect,
  name,
  className = '',
}: ListItemRadioSelectionProps) {
  // Figma: 4px padding with a 1px inside stroke (shown only when disabled), so
  // the border sits inside the padding. Hover fills bg/input/hover, no stroke.
  // Every variant aligns to the top: the radio stays by the first line when
  // the second wraps.
  const classes = [
    'flex w-full items-start gap-[4px] rounded-xl-14 border p-[3px] transition-colors duration-100 ease-figma-out',
    disabled
      ? 'pointer-events-none border-border-input-disabled bg-bg-input-disabled'
      : `cursor-pointer border-transparent ${state === 'hover' ? 'bg-bg-input-hover' : 'hover:bg-bg-input-hover'}`,
    className,
  ].join(' ')

  // Figma: Body/xS on a 19.2px line, cap-trimmed, so a description that wraps
  // to two lines stands 28px tall (Invite modal 9270:376989).
  const labelLine = label ? (
    <span
      className={`text-body-xs leading-19_2 text-trim-cap-lines ${disabled ? 'text-text-light' : 'text-text-secondary'}`}
    >
      {label}
    </span>
  ) : null
  const valueLine = value ? (
    // A long address wraps, and keeps a line break it is given: Figma sets it on
    // two lines 19.5px apart in "Address verification" (6106:109906).
    <span className="min-w-0 text-body-s leading-19_5 font-medium whitespace-pre-line text-trim-cap-lines text-text-primary">
      {value}
    </span>
  ) : null
  const icon =
    labelIcon ?? (infoIcon ? <InformationCircle className="size-[12px] shrink-0" /> : null)
  const [first, second] = layout === 'inline' ? [labelLine, valueLine] : [valueLine, labelLine]
  // Figma: the check mark sits on the first line in both types. Only if that
  // line is empty does the icon move down.
  const iconOnFirst = !!first

  function select(e: MouseEvent<HTMLDivElement>) {
    // The radio's own change handler covers clicks on the input.
    if (e.target instanceof HTMLInputElement) return
    onSelect?.(value)
  }

  return (
    <div className={classes} onClick={disabled ? undefined : select} role="presentation">
      {/* Figma oddity kept: the radio keeps its Rest look in the disabled row. */}
      <RadioButton
        textPosition="none"
        size="md"
        checked={selected}
        name={name}
        tabIndex={disabled ? -1 : undefined}
        aria-disabled={disabled || undefined}
        onChange={() => !disabled && onSelect?.(value)}
        // Named in the order the lines read: "Review, See applicants…" for Top.
        aria-label={(layout === 'inline' ? [label, value] : [value, label])
          .filter(Boolean)
          .join(', ')}
      />
      <span
        className={`flex min-w-0 flex-1 flex-col gap-[10px] ${layout === 'inline' ? 'py-[7px]' : 'pt-[6px] pb-[7px]'}`}
      >
        {first && (
          <span className="flex h-[12px] items-center gap-[2px]">
            {first}
            {iconOnFirst && icon}
          </span>
        )}
        {second && (
          <span className="flex items-center gap-[2px]">
            {second}
            {!iconOnFirst && icon}
          </span>
        )}
      </span>
    </div>
  )
}

export { ListItemRadioSelection }
export type { ListItemRadioLayout, ListItemRadioSelectionProps, ListItemRadioState }
