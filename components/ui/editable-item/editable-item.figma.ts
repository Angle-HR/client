// Editable items and Dropdown item, copied from Figma (Open HR, Components
// page, section "Selection Controls"), read 30 Nov 2026:
// - Selection Controls/✏️Editable-items, 4815:37842: 15 variants. State Rest |
//   Hover | Active/Pressed | Disabled/Next × Draggable no | yes × With Padding
//   Yes | no (Active/Pressed + Draggable + Padding has no variant in the set;
//   the designs use a local copy). Two instance-swap properties: "🔄 swap"
//   (default Radio Button, Selected, 13.8px) and "🔄 swap-Disabled" (default
//   Radio Button, unselected, Disabled), whose preferred values are the Radio
//   Button, Checkbox and Dropdown item sets. Being instance swaps, they take
//   any component, not only those (the label comes with the swapped-in
//   component). Description: "Items marked 🔄swap-disabled must have their
//   state set to disabled."
// - Selection Controls/🔽Dropdown item, 4815:74513: 2 variants, Disabled
//   Yes | no.
// In use: the options of a choice question while it's being built, in
// Inputs/Form blocks 🧱 (5402:57613, "Live on the website? = no"): one row per
// option with the grip, then an "Add Option" row in Disabled/Next.
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/editable-item-figma.test.tsx check the code.

type EditableItemState = 'rest' | 'hover' | 'active'
type EditableItemControl = 'radio' | 'checkbox' | 'checkbox-large' | 'dropdown'

/**
 * The box: hugs its content, 8px corners (Spacing/radius/sm-8px), bg/secondary,
 * a 0.5px inside stroke, clips. With Padding = Yes pads 4 all round
 * (Spacing/padding/xs-4px); With Padding = no has none.
 */
const EDITABLE_ITEM_BOX = {
  radius: 8,
  padding: { padded: 4, flush: 0 },
  bg: 'bg-secondary',
  strokeWidth: 0.5,
  clip: true,
} as const

interface EditableItemStateSpec {
  figma: string
  stroke: string
  /** Effect style, or null. */
  shadow: string | null
}

/**
 * - Rest: border/Transparent/light (black 4%, white 6% dark).
 * - Hover: border/Transparent/medium (black 8%, white 10%) and effect style
 *   general shadow/x-small (0 0.5px 1px black 8%).
 * - Active/Pressed: border/blue-accent (#3e63dd), no shadow, and the label
 *   shows a typing caret ("Option|"): it's being edited.
 * - Disabled/Next: Rest's box with the control in its Disabled state
 *   (unselected), so the control and label are at 30%. It's the "Add Option"
 *   row, and it has no grip even when Draggable = yes.
 */
const EDITABLE_ITEM_STATES: Record<EditableItemState | 'next', EditableItemStateSpec> = {
  rest: { figma: 'Rest', stroke: 'border-transparent-light', shadow: null },
  hover: { figma: 'Hover', stroke: 'border-transparent-medium', shadow: 'shadow-slots-xsmall' },
  active: { figma: 'Active/Pressed', stroke: 'border-blue-accent', shadow: null },
  next: { figma: 'Disabled/Next', stroke: 'border-transparent-light', shadow: null },
}

/**
 * Draggable = yes: the box and a grip side by side, 4px apart
 * (Spacing/gap/xs-4px), centred. The grip is Button/⦿ IconButton, 24px small,
 * 💡 light-w-hover, at Rest, with icon/grip-vertical, drag (Outline, 14px) in
 * text/Tetiary: bare at rest, bg/Transparent/light behind it on hover and
 * press, 6px corners (Figma changed it from 💡 light on 30 Nov 2026).
 * Figma oddity: the local copy for Active/Pressed with padding and the grip
 * (4815:51195, outside the set) still has 💡 light. Here every grip is the same.
 */
const EDITABLE_ITEM_DRAG = {
  gap: 4,
  handle: {
    size: 24,
    variant: 'light-w-hover',
    icon: 'grip-vertical-outline',
    iconSize: 14,
    token: 'text-tertiary',
  },
  /** Disabled/Next has no grip. */
  onNext: false,
} as const

interface EditableItemControlSpec {
  /** Which Figma component the swap puts in. */
  figma: string
  /** Height of the control row. */
  height: number
  /** Padding left and right of the control row (the checkbox's own 4px). */
  paddingX: number
  /** Gap between the glyph and the label. */
  gap: number
  /** Padding left and right of the label. */
  labelPaddingX: number
  font: string
  fontSize: number
  /** The label's colour. */
  text: string
  /** Selected or checked as Figma shows it in the designs. */
  checked: boolean
  /** The glyph's own fade inside the faded control when disabled (Figma nests it). */
  disabledGlyphOpacity?: number
}

/**
 * The swap's preferred controls, each with the label it brings. The label is
 * what's edited. The swap takes any other component too; in code, any element
 * goes in front of the label, which then takes the Radio Button's style.
 * - radio: Radio Button, 🏗️ Text size = 13.8px (24px round area, 16px circle),
 *   label Inter/Body/M/Regular 13.8px in text/primary, 3px each side.
 *   Selected in the set and in the designs.
 * - checkbox: Checkbox, Box Size 15px, Hoverable = No: 4px around the box,
 *   3px to the label, label Inter/Body/M/Regular 13.8px in text/Secondary, 3px
 *   each side. 23px tall. Unchecked in the designs (Multiple choice).
 * - checkbox-large: Checkbox, Box Size 18px, Hoverable = No: 4px around, 4px
 *   to the label, Inter/Body/L/Regular 14px in text/Secondary, 4px each side.
 *   26px tall. Unchecked in the designs (Checkbox question).
 * - dropdown: Dropdown item (below), label Inter/Body/S/Regular 13px in
 *   text/primary, 3px each side. 22px tall.
 * The control's disabled look is its own: Radio Button and Dropdown item fade
 * the whole component to 30% and the glyph again inside it (9%); Checkbox
 * fades once.
 */
const EDITABLE_ITEM_CONTROLS: Record<EditableItemControl, EditableItemControlSpec> = {
  radio: {
    figma: '🔘Radio Button, 13.8px',
    height: 24,
    paddingX: 0,
    gap: 0,
    labelPaddingX: 3,
    font: 'Inter/Body/M/Regular',
    fontSize: 13.8,
    text: 'text-primary',
    checked: true,
    disabledGlyphOpacity: 0.3,
  },
  checkbox: {
    figma: '✅Checkbox, 15px, Hoverable = No',
    height: 23,
    paddingX: 4,
    gap: 3,
    labelPaddingX: 3,
    font: 'Inter/Body/M/Regular',
    fontSize: 13.8,
    text: 'text-secondary',
    checked: false,
  },
  'checkbox-large': {
    figma: '✅Checkbox, 18px, Hoverable = No',
    height: 26,
    paddingX: 4,
    gap: 4,
    labelPaddingX: 4,
    font: 'Inter/Body/L/Regular',
    fontSize: 14,
    text: 'text-secondary',
    checked: false,
  },
  dropdown: {
    figma: '🔽Dropdown item',
    height: 22,
    paddingX: 0,
    gap: 0,
    labelPaddingX: 3,
    font: 'Inter/Body/S/Regular',
    fontSize: 13,
    text: 'text-primary',
    checked: false,
    disabledGlyphOpacity: 0.3,
  },
}

/** Disabled fades the control (glyph and label) to 30%. */
const EDITABLE_ITEM_DISABLED_OPACITY = 0.3

/**
 * Prototype: Rest and Hover go to Active/Pressed on mouse enter, Smart animate
 * 50ms Ease in; Active/Pressed goes back to Rest on mouse leave, 50ms Ease
 * out. Nothing leads to Hover. Disabled/Next has none.
 */
const EDITABLE_ITEM_MOTION = {
  toActive: { ms: 50, easing: 'ease-in' },
  toRest: { ms: 50, easing: 'ease-out' },
} as const

/**
 * Dropdown item: a 22px square with icon/chevron-down (Outline, 12px, centred)
 * in text/Tetiary, then the label in Inter/Body/S/Regular 13px, text/primary,
 * 3px each side, trimmed to cap height. Hugs. Disabled = Yes: the whole item at
 * 30% and the chevron's square again at 30%. No hover, no prototype.
 */
const DROPDOWN_ITEM = {
  area: 22,
  icon: { name: 'chevron-down-outline', size: 12, token: 'text-tertiary' },
  labelPaddingX: 3,
  font: 'Inter/Body/S/Regular',
  fontSize: 13,
  text: 'text-primary',
  disabledOpacity: 0.3,
  disabledIconOpacity: 0.3,
} as const

/** Light and dark values Figma resolves to (the code tokens match, checked 30 Nov 2026). */
const EDITABLE_ITEM_COLOURS = {
  'bg-secondary': ['#ffffff', '#171717'],
  'border-transparent-light': ['#000000 4%', '#ffffff 6%'],
  'border-transparent-medium': ['#000000 8%', '#ffffff 10%'],
  'border-blue-accent': ['#3e63dd', '#3e63dd'],
  'text-primary': ['#333333', '#ebebeb'],
  'text-secondary': ['#666666', '#b3b3b3'],
  'text-tertiary': ['#999999', '#818181'],
} as const

export {
  DROPDOWN_ITEM,
  EDITABLE_ITEM_BOX,
  EDITABLE_ITEM_COLOURS,
  EDITABLE_ITEM_CONTROLS,
  EDITABLE_ITEM_DISABLED_OPACITY,
  EDITABLE_ITEM_DRAG,
  EDITABLE_ITEM_MOTION,
  EDITABLE_ITEM_STATES,
}
export type { EditableItemControl, EditableItemControlSpec, EditableItemState }
