'use client'

import { TextareaField } from '../textarea/textarea-field'

import { RICH_TEXT_LAYOUT, type RichTextState } from './rich-text.figma'

import type { ToolbarTool } from '../textarea/textarea-field'
import type { FocusEventHandler, ReactNode } from 'react'

type RichTextFieldState = RichTextState

interface RichTextFieldProps {
  /** Pins a Figma state (for docs and tests). Normally the field follows hover, focus and its text. */
  state?: RichTextFieldState
  /** HTML. */
  value?: string
  defaultValue?: string
  placeholder?: string
  /** The HTML as it changes ('' when emptied). */
  onChange?: (html: string) => void
  onBlur?: FocusEventHandler<HTMLDivElement>
  /** Figma's 📝 Show tool bar: Bold, Italic, Underline, Bulleted and Numbered list. On by default. */
  showToolbar?: boolean
  /** Figma's ✨ show-sec_actions: a button pinned to the top right. */
  showActionButton?: boolean
  actionButton?: ReactNode
  /**
   * The text's own height in px, inside the toolbar and padding: it starts at
   * `min` and scrolls past `max`. The corner handle stops at `dragMax`, or at
   * `max` without one. Not in Figma, whose field grows from 80px;
   * for long text such as a job description. Rich text only.
   */
  editorHeight?: { min?: number; max?: number; dragMax?: number }
  /** Toolbar buttons in place of the two lists, as in the Signatures dialog. */
  tools?: ReadonlyArray<ToolbarTool>
  /** Cleans the HTML the field is given; see the text area's field. */
  cleanHtml?: (html: string) => string
  /** The tallest the whole field gets, in px, in place of the modal's 200. */
  maxHeight?: number
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  id?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean | 'true' | 'false'
  className?: string
}

/**
 * A box for formatted text: headings, paragraphs and lists, laid out in
 * blocks that can be dragged into a new order. Pasted formatting is kept.
 * Figma: .Subcomponents/Input/Rich-text, built on the text area's field.
 */
function RichTextField({
  state,
  value,
  defaultValue,
  placeholder = RICH_TEXT_LAYOUT.placeholder,
  onChange,
  onBlur,
  showToolbar = true,
  showActionButton = false,
  actionButton,
  required,
  ...props
}: RichTextFieldProps) {
  return (
    <TextareaField
      richText
      state={state}
      value={value}
      defaultValue={defaultValue}
      placeholder={placeholder}
      onValueChange={onChange}
      onBlur={onBlur as unknown as FocusEventHandler<HTMLTextAreaElement>}
      showToolbar={showToolbar}
      action={showActionButton ? actionButton : undefined}
      aria-required={required || undefined}
      {...props}
    />
  )
}

export { RichTextField }
export type { RichTextFieldProps, RichTextFieldState }
