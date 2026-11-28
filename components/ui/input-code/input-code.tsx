'use client'

import { forwardRef, useId, type ReactNode } from 'react'

import { HelperText, type HelperTextState } from '../input/helper-text'
import { LabelWrapper } from '../input/label-wrapper'

import { CodeField, type CodeFieldProps } from './code-field'

interface InputCodeProps extends Omit<CodeFieldProps, 'invalid'> {
  label?: string
  /** Figma's "Show Label". On by default; without a label, pass `aria-label`. */
  showLabel?: boolean
  helperText?: ReactNode
  /** The helper's colour. Figma keeps it grey (neutral) in every state, Error included. */
  helperState?: HelperTextState
  /** Figma's "Show Helper". On by default. */
  showHelper?: boolean
  /** Turns the field pink and shows this message in place of the helper. */
  errorText?: string
  required?: boolean
}

/**
 * A labelled box for code, such as a JSON payload. Figma: Inputs/Code. The
 * label, field and helper are 6px apart; the helper has no inset.
 */
const InputCode = forwardRef<HTMLTextAreaElement, InputCodeProps>(function InputCode(
  {
    label,
    showLabel = true,
    helperText,
    helperState = 'neutral',
    showHelper = true,
    errorText,
    required,
    id: externalId,
    className = '',
    state,
    'aria-describedby': describedBy,
    ...props
  },
  ref,
) {
  const generatedId = useId()
  const fieldId = externalId || generatedId
  const helperId = `${fieldId}-helper`
  const hasError = !!errorText || state === 'error'
  const helper = errorText || helperText
  const describe = (showHelper || !!errorText) && helper

  return (
    <div className={`flex flex-col gap-[6px] ${className}`}>
      {showLabel && label ? (
        <LabelWrapper label={label} required={required} htmlFor={fieldId} />
      ) : null}
      <CodeField
        ref={ref}
        id={fieldId}
        state={state}
        invalid={hasError}
        required={required}
        {...props}
        aria-describedby={describe ? helperId : describedBy}
      />
      {describe ? (
        // Figma keeps the helper grey on Error; the message is still announced.
        <div role={errorText ? 'alert' : undefined} className="flex">
          <HelperText id={helperId} state={helperState} inset={false}>
            {helper}
          </HelperText>
        </div>
      ) : null}
    </div>
  )
})

export { InputCode }
export type { InputCodeProps }
