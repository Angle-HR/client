'use client'

import { useId, useState, type HTMLAttributes } from 'react'

import { LinearSelectionItem } from './linear-selection-item'

interface LinearScaleProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue' | 'role'
> {
  /** The first answer. Figma's Form blocks go from 1… */
  min?: number
  /** …to 10. */
  max?: number
  /** The chosen answer, when you control it. `null` for none. */
  value?: number | null
  /** The answer chosen at first, when the scale keeps its own. */
  defaultValue?: number | null
  /** Called with the answer when one is chosen, by pointer or with the arrow keys. */
  onChange?: (value: number) => void
  /** The radios' name, for a form. One is made up if you don't give it. */
  name?: string
  disabled?: boolean
  required?: boolean
  /** Figma's "live = yes" on the chosen answer: a 1px stroke instead of 0.5px. */
  live?: boolean
}

/**
 * A linear scale question's answers, as Figma's Form blocks lay them out: one
 * Linear selection item per number, 4px apart. It's a radio group: Tab goes to
 * the chosen answer (or the first), the arrow keys choose the next or the
 * previous one. Name it with `aria-label` or `aria-labelledby`.
 */
function LinearScale({
  min = 1,
  max = 10,
  value,
  defaultValue = null,
  onChange,
  name,
  disabled = false,
  required = false,
  live = false,
  className = '',
  ...props
}: LinearScaleProps) {
  const [own, setOwn] = useState<number | null>(defaultValue)
  const chosen = value !== undefined ? value : own
  const fallbackName = useId()
  const values = Array.from({ length: Math.max(0, max - min + 1) }, (_, index) => min + index)

  return (
    <div
      role="radiogroup"
      aria-disabled={disabled || undefined}
      aria-required={required || undefined}
      // Not in Figma: the row wraps when there isn't room for every answer.
      className={`flex flex-wrap gap-[4px] ${className}`}
      {...props}
    >
      {values.map((item) => (
        <LinearSelectionItem
          key={item}
          name={name ?? fallbackName}
          value={item}
          checked={chosen === item}
          disabled={disabled}
          required={required}
          live={live}
          onChange={() => {
            setOwn(item)
            onChange?.(item)
          }}
        >
          {item}
        </LinearSelectionItem>
      ))}
    </div>
  )
}

export { LinearScale }
export type { LinearScaleProps }
