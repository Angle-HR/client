'use client'

import { Fragment, useRef, type KeyboardEvent, type ReactNode } from 'react'

import { Divider } from '../notification/divider'

import { SegmentedControlItem } from './segmented-control-item'

interface SegmentedControlOption<Key extends string = string> {
  key: Key
  label: string
  /** Figma's "Show #️⃣ Counter": "· 12" after the label. */
  count?: number
}

interface SegmentedControlProps<Key extends string = string> {
  /** The options, in order. Figma draws 2 or 3. */
  options: ReadonlyArray<SegmentedControlOption<Key>>
  /** Key of the selected option. One option is always selected. */
  value: Key
  /** Called with the option's key on click and on the arrow keys. */
  onValueChange: (key: Key) => void
  /** Figma's "With Divider ?": a short upright line between each pair of options. */
  dividers?: boolean
  /** Names the group for screen readers. */
  'aria-label'?: string
  /** Or point at a visible label. */
  'aria-labelledby'?: string
  className?: string
}

/**
 * A row of options where one is always selected, shown raised on a grey
 * track. Figma: Inputs/SegmentedControl 🎛️ (9863:63492), values in
 * segmented-control.figma.ts.
 *
 * It's a radio group: Tab reaches the selected option, and the arrow keys
 * move the selection, wrapping at the ends.
 */
function SegmentedControl<Key extends string = string>({
  options,
  value,
  onValueChange,
  dividers = false,
  className = '',
  ...props
}: SegmentedControlProps<Key>): ReactNode {
  const groupRef = useRef<HTMLDivElement>(null)
  const selectedIndex = options.findIndex((option) => option.key === value)

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = Math.max(selectedIndex, 0)
    let next = index
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % options.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (index - 1 + options.length) % options.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = options.length - 1
    else return

    const target = options[next]
    if (!target) return
    event.preventDefault()
    onValueChange(target.key)
    groupRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
  }

  return (
    // Figma: 2px padding, 5px corners, bg/Transparent/light, no gap, hugs its
    // options and clips them. 26px tall round the 22px options.
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={props['aria-label']}
      aria-labelledby={props['aria-labelledby']}
      className={`inline-flex shrink-0 items-center overflow-clip rounded-sm-5 bg-bg-transparent-light p-[2px] ${className}`}
      onKeyDown={handleKeyDown}
    >
      {options.map((option, index) => (
        <Fragment key={option.key}>
          {dividers && index > 0 ? (
            // Figma: the 1px Padded Divider turned upright, a 4 × 12 box
            // centred on the track.
            <span className="flex h-[12px] shrink-0">
              <Divider padded orientation="vertical" />
            </span>
          ) : null}
          <SegmentedControlItem
            label={option.label}
            count={option.count}
            selected={option.key === value}
            // Tab lands on the selected option (or the first, if none is).
            tabIndex={index === Math.max(selectedIndex, 0) ? 0 : -1}
            onClick={() => onValueChange(option.key)}
          />
        </Fragment>
      ))}
    </div>
  )
}

export { SegmentedControl }
export type { SegmentedControlOption, SegmentedControlProps }
