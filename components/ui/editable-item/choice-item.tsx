'use client'

import { forwardRef, type InputHTMLAttributes } from 'react'

import { Checkbox } from '../selection-controls/checkbox'
import { RadioButton } from '../selection-controls/radio-button'

interface ChoiceItemProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'size' | 'children'
> {
  /** A Radio Button (one answer) or the 18px Checkbox (several). */
  type: 'radio' | 'checkbox'
  label: string
}

/**
 * An answer a candidate picks: Figma's ✏️Editable-items as the live Form
 * blocks use them (5402:57596 Single choice, 5402:57595 Multiple choice),
 * Draggable = no, With Padding = Yes. Rest and Hover are Editable item's.
 * Not in Figma: it can narrow to its container, and a long label then wraps.
 */
const BOX =
  'flex w-fit max-w-full min-w-0 overflow-clip rounded-sm-8 bg-bg-secondary p-[4px] ' +
  'shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-light)] ' +
  'hover:shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)] ' +
  'transition-shadow duration-[50ms] ease-figma-out hover:ease-figma-in motion-reduce:transition-none'

/** Not in Figma: a press on the box's 4px padding counts too (the box clips the rest). */
const WHOLE_BOX = "relative after:absolute after:-inset-[4px] after:content-['']"

const ChoiceItem = forwardRef<HTMLInputElement, ChoiceItemProps>(function ChoiceItem(
  { type, label, className = '', ...props },
  ref,
) {
  return (
    <span data-part="choice" className={`${BOX} ${className}`}>
      {type === 'radio' ? (
        <RadioButton ref={ref} size="md" label={label} className={WHOLE_BOX} {...props} />
      ) : (
        <Checkbox
          ref={ref}
          size={18}
          hoverable={false}
          label={label}
          className={WHOLE_BOX}
          {...props}
        />
      )}
    </span>
  )
})

export { ChoiceItem }
export type { ChoiceItemProps }
