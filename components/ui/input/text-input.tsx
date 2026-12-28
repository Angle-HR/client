'use client'

import { forwardRef, useId, type ReactNode } from 'react'

import { HelperText, type HelperTextState } from './helper-text'
import { Input, type InputSize } from './input'
import { LabelWrapper } from './label-wrapper'

type TextInputSize = 'sm' | 'md'

interface TextInputProps {
  size?: TextInputSize
  label?: string
  showLabel?: boolean
  showHelper?: boolean
  helperText?: string
  helperState?: HelperTextState
  errorText?: string
  /** The error look without a message, when the message is shown elsewhere (the address fields, 6106:108040). */
  invalid?: boolean
  placeholder?: string
  value?: string
  defaultValue?: string
  onChange?: React.ChangeEventHandler<HTMLInputElement>
  onFocus?: React.FocusEventHandler<HTMLInputElement>
  onBlur?: React.FocusEventHandler<HTMLInputElement>
  showPrefixIcon?: boolean
  prefixIcon?: ReactNode
  suffix?: 'none' | 'icon' | 'button'
  suffixIcon?: ReactNode
  suffixButton?: ReactNode
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  type?: string
  name?: string
  id?: string
  autoComplete?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  className?: string
}

const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  {
    size = 'md',
    label,
    showLabel = true,
    showHelper = true,
    helperText,
    helperState = 'neutral',
    errorText,
    invalid = false,
    placeholder,
    value,
    defaultValue,
    onChange,
    onFocus,
    onBlur,
    showPrefixIcon = false,
    prefixIcon,
    suffix,
    suffixIcon,
    suffixButton,
    disabled,
    readOnly,
    required,
    type,
    name,
    id: externalId,
    autoComplete,
    className = '',
    ...props
  },
  ref,
) {
  const generatedId = useId()
  const inputId = externalId || generatedId
  const helperId = `${inputId}-helper`
  const hasError = !!errorText
  const displayHelperState = hasError ? 'error' : helperState
  const displayHelperText = hasError ? errorText : helperText

  return (
    // Label, field and helper 6px apart: the gap-6 token, in rem, so from
    // 1600px wide it grows with the text (globals.css, "Wide screens").
    <div className={`flex flex-col gap-6 ${className}`}>
      {showLabel && label && <LabelWrapper label={label} required={required} htmlFor={inputId} />}
      <Input
        ref={ref}
        id={inputId}
        size={size as InputSize}
        placeholder={placeholder}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        onFocus={onFocus}
        onBlur={onBlur}
        showPrefixIcon={showPrefixIcon}
        prefixIcon={prefixIcon}
        suffix={suffix}
        suffixIcon={suffixIcon}
        suffixButton={suffixButton}
        disabled={disabled}
        readOnly={readOnly}
        type={type}
        name={name}
        autoComplete={autoComplete}
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-labelledby']}
        aria-invalid={hasError || invalid}
        status={hasError || invalid ? 'error' : helperState === 'success' ? 'success' : undefined}
        aria-required={required}
        aria-describedby={showHelper || hasError ? helperId : props['aria-describedby']}
      />
      {(showHelper || hasError) && displayHelperText && (
        <HelperText id={helperId} state={displayHelperState}>
          {displayHelperText}
        </HelperText>
      )}
    </div>
  )
})

export { TextInput }
export type { TextInputProps, TextInputSize }
