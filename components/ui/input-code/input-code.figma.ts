// Code input, copied from Figma (Open HR):
// - the field: .Subcomponents/Input/Code, node 997:24057, 7 variants
//   (State = Place holder, Hover, Focus, Selected, Filled, Error, Disabled;
//   Show tool bar, show-sec_actions, Swap-buttons, Input Text, Place holder)
// - the labelled field: Inputs/Code 👩‍💻, node 1053:47760, 7 variants
//   (state = the same seven; Label, Show Label, Show Helper)
// Values are the token names Figma binds, as CSS variable suffixes. Tests
// check code-field.tsx and input-code.tsx against this.

type CodeFieldState =
  | 'placeholder'
  | 'hover'
  | 'focus'
  | 'selected'
  | 'filled'
  | 'error'
  | 'disabled'

/**
 * The field: a column 12px in (a 1px inside border), 12px between parts, 8px
 * corners, children aligned right. Top to bottom: the tool bar, the text box,
 * and the secondary action (hidden by default). Width fills its container.
 */
const CODE_FIELD_LAYOUT = {
  padding: 12,
  gap: 12,
  radius: 8,
  border: 1,
  align: 'end',
  /** The rest height with one line: 12 + 24 + 12 + 25 + 12. */
  restHeight: 85,
  /**
   * Text box: 4px above the first line's cap height, 12px below the last.
   * 25px for one line, 232px for ten. It grows with the code; no max height.
   */
  textBox: { paddingTop: 4, paddingBottom: 12, oneLine: 25, tenLines: 232 },
  text: { style: 'Mono/Body/S/Regular', family: 'Fira Code', fontSize: 13, lineHeight: 23 },
  placeholder: 'Enter some code',
} as const

/**
 * The tool bar: Button, 24px small, Tetiary, Default accent, labelled with
 * the language ("JSON") and a 14px chevron-down after it.
 */
const CODE_FIELD_TOOLBAR = {
  button: { variant: 'tertiary', accent: 'default', size: 'sm' },
  label: 'JSON',
  suffixIcon: 'chevron-down',
} as const

/**
 * The secondary action: off by default (show-sec_actions = false). Figma's
 * stand-in is a 24px Tetiary Blue "Generate" button with a prefix icon, and it
 * can be swapped for any button. It sits under the text box, on the right.
 */
const CODE_FIELD_SECONDARY = {
  shown: false,
  button: { variant: 'tertiary', accent: 'blue', size: 'sm' },
  label: 'Generate',
  position: 'below',
} as const

/** Per state: field fill and border, and the colour of the placeholder. */
const CODE_FIELD_STATES: Record<
  CodeFieldState,
  { bg: string; border: string; placeholder: string; highlight?: string }
> = {
  placeholder: {
    bg: 'bg-input-placeholder',
    border: 'border-input-placeholder',
    placeholder: 'text-input-placeholder',
  },
  // The border token is 10% black / white.
  hover: { bg: 'bg-input-hover', border: 'border-input-hover', placeholder: 'text-input-hover' },
  focus: {
    bg: 'bg-input-focus',
    border: 'border-input-focus',
    placeholder: 'text-input-placeholder',
  },
  // Focus with the whole text selected: the text box takes bg/input/hilighted
  // (22% blue in light, 17% in dark; the alpha is in the token).
  selected: {
    bg: 'bg-input-focus',
    border: 'border-input-focus',
    placeholder: 'text-input-placeholder',
    highlight: 'bg-input-highlighted',
  },
  filled: {
    bg: 'bg-input-filled',
    border: 'border-input-filled',
    placeholder: 'text-input-placeholder',
  },
  error: {
    bg: 'bg-input-error',
    border: 'border-input-error',
    placeholder: 'text-input-placeholder',
  },
  // The text token is 20% black / white; nothing else is faded.
  disabled: {
    bg: 'bg-input-disabled',
    border: 'border-input-disabled',
    placeholder: 'text-input-disabled',
  },
}

/**
 * Code colours (Focus, Selected, Filled and Error all bind the same two):
 * string values in json-txt-green; keys, punctuation and everything else in
 * json-txt-black.
 */
const CODE_SYNTAX = {
  value: 'text-input-json-txt-green',
  other: 'text-input-json-txt-black',
} as const

/**
 * Prototype: Place holder → Hover on mouse enter (Dissolve 100ms, ease in),
 * back on leave (ease out); click → Focus (100ms, ease out). Only the empty
 * field hovers.
 */
const CODE_FIELD_MOTION = {
  duration: 100,
  hoverIn: 'ease-figma-in',
  out: 'ease-figma-out',
} as const

/**
 * The labelled field: label-wrapper (3px inset), the field, and Helper-Text
 * with no inset, 6px apart. The helper stays text/light in every state,
 * Error included.
 */
const INPUT_CODE_FIGMA = {
  gap: 6,
  label: 'label-wrapper',
  helper: { inset: false, colour: 'text-light' },
} as const

/*
 * Figma oddities, kept:
 * - The labelled set's Error keeps the helper grey (text/light); only the
 *   field turns pink. The message is still announced.
 * - Only the empty field has a hover state. The prototype goes Filled → Focus
 *   on mouse leave; the code follows real focus.
 * - Figma names the highlight token "hilighted"; the code's is "highlighted".
 *
 * Figma slips, not copied:
 * - The field's own Disabled placeholder is Inter 13/19.5 with no text style;
 *   every other state, and the labelled set's Disabled, use Fira Code
 *   (Mono/Body/S). The code uses Fira Code throughout.
 *
 * Not in Figma, kept in code:
 * - A drag handle in the bottom-right corner sets the field's height (never
 *   under the 85px rest height); the code then scrolls inside it, with the
 *   design system's scrollbar. Double-click the handle to go back to
 *   growing with the code. The same handle as the text area.
 * - The language button only reports a click (onLanguageClick); Figma has no
 *   language menu.
 * - Numbers, true, false and null are black; Figma's example has only strings.
 * - Other languages than JSON show in black, unhighlighted.
 * - 16px text below the md breakpoint, so iOS Safari doesn't zoom on focus.
 */

export {
  CODE_FIELD_LAYOUT,
  CODE_FIELD_MOTION,
  CODE_FIELD_SECONDARY,
  CODE_FIELD_STATES,
  CODE_FIELD_TOOLBAR,
  CODE_SYNTAX,
  INPUT_CODE_FIGMA,
}
export type { CodeFieldState }
