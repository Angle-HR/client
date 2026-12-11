'use client'

import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react'

import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { Checkbox } from '../selection-controls/checkbox'
import { RadioButton } from '../selection-controls/radio-button'

import { DropdownGlyph } from './dropdown-item'
import { EDITABLE_ITEM_CONTROLS } from './editable-item.figma'

import type { EditableItemControl, EditableItemState } from './editable-item.figma'

// Class strings are written out so Tailwind sees them; the spec test checks
// them against editable-item.figma.ts.

/**
 * The box: hugs, 8px corners, bg/secondary, clips. Not in Figma: it can
 * narrow to fit its container, and long text then scrolls inside the field.
 */
const BOX = 'flex w-fit max-w-full min-w-0 flex-col overflow-clip rounded-sm-8 bg-bg-secondary'
const PADDING = { padded: 'p-[4px]', flush: '' } as const

/** The 0.5px inside stroke per state (inset shadows: borders snap to whole pixels). */
const STROKE: Record<EditableItemState, string> = {
  rest: 'shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-light)]',
  hover:
    'shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)]',
  active: 'shadow-[inset_0_0_0_0.5px_var(--color-border-blue-accent)]',
}

/**
 * Live states: Hover under the pointer, Active/Pressed while the label is
 * being edited (it wins over Hover). Figma's 50ms: Ease in on the way in, Ease
 * out on the way back.
 */
const LIVE =
  'hover:not-focus-within:shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-slots-xsmall)] focus-within:shadow-[inset_0_0_0_0.5px_var(--color-border-blue-accent)] transition-shadow duration-[50ms] ease-figma-out hover:ease-figma-in focus-within:ease-figma-in motion-reduce:transition-none'

/** The control row each swap brings. */
const CONTROL_ROW: Record<EditableItemControl, string> = {
  radio: 'h-[24px]',
  checkbox: 'h-[23px] gap-[3px] px-[4px]',
  'checkbox-large': 'h-[26px] gap-[4px] px-[4px]',
  dropdown: 'h-[22px]',
}

/**
 * Figma's swap takes any component. A preset brings Figma's control and its
 * label style; anything else is shown as given, and the label takes the Radio
 * Button's style (the swap's default).
 */
type EditableItemControlProp = EditableItemControl | ReactElement

const isPreset = (control: EditableItemControlProp): control is EditableItemControl =>
  typeof control === 'string'

/** A swapped-in element's row hugs it, as Figma's auto layout does. */
const rowFor = (control: EditableItemControlProp) => (isPreset(control) ? CONTROL_ROW[control] : '')
const labelFor = (control: EditableItemControlProp) =>
  isPreset(control) ? LABEL[control] : LABEL.radio

/** The label each swap brings: size, colour and side padding. */
const LABEL: Record<EditableItemControl, string> = {
  radio: 'px-[3px] text-body-m text-text-primary',
  checkbox: 'px-[3px] text-body-m text-text-secondary',
  'checkbox-large': 'px-[4px] text-body-l text-text-secondary',
  dropdown: 'px-[3px] text-body-s text-text-primary',
}

/**
 * What's in front of the label. Figma's controls are shown, not used: they
 * can't be clicked or focused. Anything else is shown as given, except in the
 * Add Option row, which is a button and so can't hold anything interactive.
 */
function Glyph({
  control,
  checked,
  faded,
}: {
  control: EditableItemControlProp
  checked: boolean
  faded: boolean
}) {
  if (!isPreset(control)) {
    return (
      <span
        inert={faded || undefined}
        data-part="glyph"
        className={`flex shrink-0 items-center ${faded ? 'pointer-events-none' : ''}`}
      >
        {control}
      </span>
    )
  }
  const inner = faded && EDITABLE_ITEM_CONTROLS[control].disabledGlyphOpacity ? 'opacity-30' : ''
  let glyph: ReactNode
  if (control === 'radio') {
    glyph = <RadioButton textPosition="none" size="md" checked={checked} readOnly tabIndex={-1} />
  } else if (control === 'dropdown') {
    return (
      <span inert className="pointer-events-none flex">
        <DropdownGlyph disabled={faded} />
      </span>
    )
  } else {
    glyph = (
      <Checkbox
        size={control === 'checkbox' ? 15 : 18}
        hoverable={false}
        checked={checked}
        readOnly
        tabIndex={-1}
      />
    )
  }
  return (
    <span inert data-part="glyph" className={`pointer-events-none flex ${inner}`}>
      {glyph}
    </span>
  )
}

interface EditableItemProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'size' | 'checked' | 'type'
> {
  /** The label field's accessible name, e.g. "Option 2". */
  label: string
  /**
   * What Figma's "🔄 swap" puts in front of the label: one of Figma's controls
   * (`radio`, the default, `checkbox`, `checkbox-large`, `dropdown`), or any
   * element, as the swap takes any component.
   */
  control?: EditableItemControlProp
  /**
   * Whether the radio or checkbox shows selected. Defaults to how the designs
   * show them: radios selected, checkboxes not. Not used for other elements.
   */
  checked?: boolean
  /** Figma's "With Padding": 4px round the control (default), or none. */
  padded?: boolean
  /**
   * Figma's "Draggable = yes": adds the grip after the box, with these props
   * (give it an `aria-label` and the drag or key handlers that move the item).
   */
  handle?: ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label': string }
  /** Pins a state, for docs. Without it, Hover and Active follow the pointer and focus. */
  state?: EditableItemState
  /** On the outer element (the box, or the box and grip). */
  className?: string
}

/**
 * An option you can rename in place: the control it will have, and its label
 * as a text field. Figma: Selection Controls/✏️Editable-items (4815:37842),
 * values in editable-item.figma.ts.
 */
const EditableItem = forwardRef<HTMLInputElement, EditableItemProps>(function EditableItem(
  {
    label,
    control = 'radio',
    checked = isPreset(control) ? EDITABLE_ITEM_CONTROLS[control].checked : false,
    padded = true,
    handle,
    state,
    className = '',
    placeholder,
    value,
    ...props
  },
  ref,
) {
  const text = String(value ?? '')
  const box = (
    <span
      data-part="box"
      data-state={state}
      className={`${BOX} ${padded ? PADDING.padded : PADDING.flush} ${state ? STROKE[state] : `${STROKE.rest} ${LIVE}`} ${handle ? '' : className}`}
    >
      <span className={`flex items-center ${rowFor(control)}`}>
        <Glyph control={control} checked={checked} faded={false} />
        <input
          ref={ref}
          type="text"
          aria-label={label}
          value={value}
          placeholder={placeholder}
          // field-sizing hugs the text, as Figma's label does; size is the
          // fallback where it isn't supported.
          size={Math.max(1, (text || placeholder || '').length)}
          className={`h-full min-w-0 bg-transparent font-regular text-ellipsis outline-none [field-sizing:content] placeholder:text-text-tertiary ${labelFor(control)}`}
          {...props}
        />
      </span>
    </span>
  )
  if (!handle) return box
  return (
    <span className={`flex w-fit max-w-full items-center gap-[4px] ${className}`}>
      {box}
      <IconButton
        variant="light-w-hover"
        size="sm"
        icon={<MaskIcon src="/dashboard/icons/grip-vertical-outline.svg" size={14} />}
        {...handle}
        className={`shrink-0 cursor-grab active:cursor-grabbing ${handle.className ?? ''}`}
      />
    </span>
  )
})

interface EditableItemAddProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The control, as on the items above it: one of Figma's, or any element. */
  control?: EditableItemControlProp
  /** Figma's "With Padding". */
  padded?: boolean
  /** The label. Figma's is "Add Option". */
  children?: ReactNode
}

/**
 * The row after the options that adds one: Figma's Editable-items in
 * Disabled/Next. The control and label are at 30%, and it has no grip.
 */
function EditableItemAdd({
  control = 'radio',
  padded = true,
  children = 'Add Option',
  className = '',
  type = 'button',
  ...props
}: EditableItemAddProps) {
  return (
    <button
      type={type}
      {...props}
      className={`${BOX} ${padded ? PADDING.padded : PADDING.flush} ${STROKE.rest} cursor-pointer text-left focus-visible:outline-solid focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-bg-selection-controls-selected ${className}`}
    >
      <span className={`flex items-center opacity-30 ${rowFor(control)}`}>
        <Glyph control={control} checked={false} faded />
        <span className={`whitespace-nowrap text-trim-cap font-regular ${labelFor(control)}`}>
          {children}
        </span>
      </span>
    </button>
  )
}

export { EditableItem, EditableItemAdd }
export type { EditableItemAddProps, EditableItemControlProp, EditableItemProps }
