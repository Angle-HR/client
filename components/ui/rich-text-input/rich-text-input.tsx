'use client'

import { useId, type ReactNode } from 'react'

import { Button } from '../button/button'
import { HelperText, type HelperTextState } from '../input/helper-text'
import { LabelWrapper } from '../input/label-wrapper'

import { RichTextField, type RichTextFieldState } from './rich-text-field'

interface RichTextInputProps {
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
  /** Pins a Figma state (for docs). */
  state?: RichTextFieldState
  /** HTML. */
  value?: string
  defaultValue?: string
  placeholder?: string
  /** The HTML as it changes ('' when emptied). */
  onChange?: (value: string) => void
  onBlur?: () => void
  showToolbar?: boolean
  /** A Format / Apply pair at the top right. Prefer `toolbarAction` for one button. */
  showActionButton?: boolean
  actionButtonLabel?: string
  onAction?: () => void
  showSecondaryActions?: boolean
  /** A control of the caller's own at the top right, e.g. "Generate". */
  toolbarAction?: ReactNode
  /**
   * The text's own height in px, inside the toolbar and padding: it starts at
   * `min` and scrolls past `max`. The corner handle stops at `dragMax`, or at
   * `max` without one. Not in Figma, whose field grows from 80px;
   * for long text such as a job description. Rich text only.
   */
  editorHeight?: { min?: number; max?: number; dragMax?: number }
  disabled?: boolean
  required?: boolean
  id?: string
  name?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  className?: string
}

/**
 * A labelled rich text box. Figma: Inputs/RichText. The label, field and
 * helper are 6px apart; the helper has no inset and stays grey on error.
 */
function RichTextInput({
  label,
  showLabel = true,
  helperText,
  helperState = 'neutral',
  showHelper = true,
  errorText,
  state,
  onBlur,
  showActionButton = false,
  actionButtonLabel,
  onAction,
  showSecondaryActions = false,
  toolbarAction,
  required,
  id: externalId,
  name,
  className = '',
  ...props
}: RichTextInputProps) {
  const generatedId = useId()
  const fieldId = externalId || generatedId
  const helperId = `${fieldId}-helper`
  const hasError = !!errorText || state === 'error'
  const helper = errorText || helperText
  const describe = (showHelper || !!errorText) && helper

  const action =
    toolbarAction ??
    (showActionButton ? (
      <span className="inline-flex gap-[4px]">
        {showSecondaryActions ? (
          <Button variant="secondary" size="sm" onClick={onAction}>
            Cancel
          </Button>
        ) : null}
        <Button variant="tertiary" accent="blue" size="sm" onClick={onAction}>
          {actionButtonLabel ?? 'Apply'}
        </Button>
      </span>
    ) : undefined)

  return (
    <div className={`flex flex-col gap-6 ${className}`}>
      {showLabel && label ? (
        <LabelWrapper label={label} required={required} id={`${fieldId}-label`} />
      ) : null}
      <RichTextField
        id={fieldId}
        state={state}
        onBlur={onBlur ? () => onBlur() : undefined}
        showActionButton={Boolean(action)}
        actionButton={action}
        required={required}
        aria-labelledby={
          props['aria-labelledby'] ?? (showLabel && label ? `${fieldId}-label` : undefined)
        }
        aria-invalid={hasError || undefined}
        aria-describedby={describe ? helperId : undefined}
        {...props}
      />
      {name ? <input type="hidden" name={name} value={props.value ?? ''} /> : null}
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
}

export { RichTextInput }
export type { RichTextInputProps }
