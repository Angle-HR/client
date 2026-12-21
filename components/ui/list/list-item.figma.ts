// List items, copied from Figma (Open HR), section "List":
// - .Subcomponents/Content   1093:25736  (24 variants)
// - Default 🔲               2313:63615  (12)
// - with Icon and avatar ℹ️  2336:64045  (6)
// - Selected ✅              2336:64258  (16)
// - Multi-Select ☑️          1435:25352  (16)
// - Button ⦿                 2336:64697  (48)
// - 🔁Toggle                 4393:25519  (8)
// - Radio selection 🔘       2906:32286  (10)
// - .Subcomponents/Picker    1127:43938  (10)
// - Prod                     9312:558407 (3)
// - Custom illustration      9005:497914 (4)
// - scrollbar                3478:17263        see scrollbar.figma.ts
// Values are the token names Figma binds. Tests in
// components/ui/__tests__/list-item-figma.test.tsx check the code against this.

type ListItemSize = 32 | 24

/** Every row in Figma fills its container (Layout sizing: Fill). */
const LIST_ITEM_SIZES = {
  32: { height: 32, radius: 8, icon: 14, iconContainer: { size: 24, radius: 7, padding: 5 } },
  24: { height: 24, radius: 7, icon: 13, iconContainer: { size: 15, radius: 5, padding: 1 } },
} as const

/** The shared inside of a row: icon, main text, sub-text. */
const LIST_ITEM_CONTENT = {
  gap: 6, // icon to text
  textGap: 4, // main text to sub-text
  main: { style: 'Body/S/Regular', size: 13, colour: 'text-secondary' }, // same in Rest and Hover
  sub: { style: 'Body/xS/Regular', size: 12, colour: 'text-light' },
  separator: { char: '·', style: 'Body/S/Regular', colour: 'text-light' },
  icon: { rest: 'text-tertiary', hover: 'text-secondary' },
  // The component's note: "When replacing an icon with an image, set size to
  // 16px", as the Managed by list's avatars are (7964:212981).
  imageSize: 16,
  iconContainerFill: 'bg-transparent-light',
  disabledOpacity: 0.3, // the whole Content, in Content's own Disabled state
} as const

/** Hover fill shared by every 32/24 row. Its 4% is the variable's own alpha. */
const LIST_ITEM_HOVER = 'bg-transparent-light'

const LIST_ITEM_DEFAULT = {
  padding: { 32: [0, 6, 0, 6], 24: [0, 6, 0, 6] },
  gap: 8,
  rest: { text: 'text-secondary', icon: 'text-tertiary' },
  hover: { bg: LIST_ITEM_HOVER, text: 'text-secondary', icon: 'text-secondary' },
  disabled: { text: 'text-tertiary', icon: 'text-tertiary', opacity: 1 },
  danger: {
    rest: { text: 'text-error', icon: 'text-error' },
    hover: { bg: 'bg-danger', text: 'text-error', icon: 'text-error' },
    disabled: { text: 'red-9', icon: 'red-9' },
  },
  motion: { hoverIn: { ms: 100, easing: 'ease-in' }, hoverOut: { ms: 100, easing: 'ease-out' } },
} as const

const LIST_ITEM_WITH_ICON = {
  padding: { 32: [0, 8, 0, 6], 24: [0, 5, 0, 6] },
  gap: 8,
  trailing: { icon: 'no-symbol-outline', size: 14, colour: 'text-light' }, // every state
  disabled: { text: 'text-tertiary', icon: 'text-tertiary' },
  motion: { hoverIn: { ms: 100, easing: 'ease-in' }, hoverOut: { ms: 100, easing: 'ease-in' } },
} as const

const LIST_ITEM_SELECTED = {
  padding: { 32: [0, 8, 0, 6], 24: [0, 8, 0, 6] },
  gap: 8,
  trailing: { icon: 'check-outline', size: 14, colour: 'text-secondary' },
  tag: { color: 'green', size: 'lg', removable: true },
  motion: {
    hoverIn: { ms: 100, easing: 'ease-in' },
    hoverOut: { ms: 100, easing: 'ease-out' },
    click: { ms: 100, easing: 'ease-in' },
  },
} as const

const LIST_ITEM_MULTI_SELECT = {
  padding: { 32: [0, 6, 0, 6], 24: [0, 6, 0, 6] },
  gap: 8,
  checkbox: {
    32: { box: 14, radius: 5, stroke: 1, icon: 12 },
    24: { box: 11, radius: 3, stroke: 0.5, icon: 10 },
    // Figma binds text/inverted-white; the code's text-inverted is the same white in every theme.
    checked: { fill: 'bg-selection-controls-selected', icon: 'text-inverted' },
    unchecked: { stroke: 'border-selection-controls-rest' },
  },
  tagGap: 8,
  tag: { color: 'green', size: 'lg', removable: true },
  motion: LIST_ITEM_SELECTED.motion,
} as const

const LIST_ITEM_BUTTON = {
  padding: { 32: [0, 4, 0, 6], 24: [0, 1, 0, 6] },
  gap: 8,
  /** IconButton, 24px: "light" when there is one, "light-w-hover" in a 2px-gap group of two or three. */
  button: { size: 24, icon: 14, single: 'light', group: 'light-w-hover', groupGap: 2 },
  /** Shown on hover, or always with "Always display Button". */
  shownOn: ['hover', 'always'],
  tag: { color: 'green', size: 'lg', removable: true },
  motion: { hoverIn: { ms: 100, easing: 'ease-in' }, hoverOut: { ms: 100, easing: 'ease-out' } },
} as const

/**
 * Toggle Position (added in Figma by 10 Dec 2026): Right 🫱 (the original) puts
 * the content first and the toggle at the far end (space between, 10px gap);
 * Left 🫲 puts the toggle first, 7px from the content, both at the start. The
 * content (160px in Figma, Fill in code) and the toggle are the same in both.
 */
const LIST_ITEM_TOGGLE = {
  padding: { padded: [0, 6, 0, 6], flush: [0, 0, 0, 0] },
  gap: { right: 10, left: 7 },
  radius: 0,
  subTextAlignment: 'left',
  toggle: 'sm', // the 16px toggle, 22×14
} as const

const LIST_ITEM_RADIO = {
  padding: 4,
  gap: 4,
  radius: 14,
  /** Every variant aligns MIN: the radio sits at the top, by the first line. */
  align: 'top',
  radio: { area: 24, size: 'md' }, // Radio Button, Text size 13.8px
  text: {
    inline: { padding: [7, 0, 7, 0], first: 'sub', second: 'main' },
    top: { padding: [6, 0, 7, 0], first: 'main', second: 'sub' },
    gap: 10,
    firstLineHeight: 12,
    main: { style: 'Body/S/Medium', colour: 'text-primary' },
    sub: { style: 'Body/xS/Regular', colour: 'text-secondary' },
    /** Body/xS's 19.2px line: a sub line that wraps to two lines is 28px tall. */
    subLineHeight: 19.2,
  },
  /**
   * "show check mark" (off by default): a 12px icon/check-circle Solid, 2px
   * after the text on the first line in both types (the label when Inline,
   * the value when Top). The icon's own fill is color/black/black, but every
   * variant overrides it to text/Success (color/green/5, #4cc38a in both
   * themes). The check itself is cut out of the 9.6px circle.
   */
  check: { icon: 'check-circle-solid', size: 12, glyph: 9.6, gap: 2, colour: 'text-success' },
  states: {
    rest: { bg: null, stroke: null },
    hover: { bg: 'bg-input-hover', stroke: null },
    selected: { bg: null, stroke: null },
    'selected-hover': { bg: 'bg-input-hover', stroke: null },
    disabled: { bg: 'bg-input-disabled', stroke: 'border-input-disabled', sub: 'text-light' },
  },
  motion: { ms: 100, easing: 'ease-out' },
} as const

const LIST_ITEM_PICKER = {
  radius: 12,
  icon: 17,
  horizontal: { width: 120, padding: [18, 0, 18, 0], gap: 12 },
  vertical: {
    width: 188,
    padding: [14, 18, 14, 18],
    gap: 8,
    textPadding: [4, 0, 4, 0],
    textGap: 12,
  },
  title: 'Body/xS/SemiBold',
  states: {
    rest: {
      bg: null,
      stroke: 'border-input-placeholder',
      text: 'text-secondary',
      icon: 'text-secondary',
    },
    hover: {
      bg: 'bg-input-hover',
      stroke: 'border-input-hover',
      text: 'text-secondary',
      icon: 'text-secondary',
    },
    selected: {
      bg: 'bg-input-focus',
      stroke: 'border-input-focus',
      text: 'text-blue-accent',
      icon: 'text-blue-accent',
    },
    'selected-hover': {
      bg: 'bg-input-focus-hover',
      stroke: 'border-input-focus',
      text: 'text-blue-accent',
      icon: 'text-blue-accent',
    },
    disabled: {
      bg: 'bg-input-disabled',
      stroke: 'border-input-disabled',
      text: 'text-light',
      icon: 'text-light',
      title: 'Body/M/Regular',
    },
  },
  motion: { ms: 100, easing: 'ease-out' },
} as const

/** 🖱️ List Item/Prod (9312:558407): Rest, Hover, Disabled. 252×65 in Figma. */
const LIST_ITEM_PROD = {
  padding: 8,
  radius: 14,
  number: { box: 24, style: 'Mono/Caption/M/Medium', colour: 'text-secondary' },
  text: { padding: [6, 8, 7, 8], gap: 14, titleRow: 12, subRow: 10, rowGap: 2 },
  title: { style: 'Body/L/Medium' },
  sub: { style: 'Body/M/Regular' },
  /**
   * "show check mark": 12px icon/check-circle Solid, 2px after the title. As
   * in Radio selection, the icon's default color/black/black is overridden to
   * text/Success (color/green/5, #4cc38a in both themes) in every state,
   * disabled included. The check is cut out of the 9.6px circle.
   */
  check: { icon: 'check-circle-solid', size: 12, glyph: 9.6, gap: 2, colour: 'text-success' },
  rest: { bg: null, title: 'text-primary', sub: 'text-secondary', number: 'text-secondary' },
  hover: {
    bg: LIST_ITEM_HOVER,
    title: 'text-primary',
    sub: 'text-secondary',
    number: 'text-secondary',
  },
  disabled: { bg: null, title: 'text-tertiary', sub: 'text-light', number: 'text-secondary' },
  motion: { duration: 100, in: 'ease-out', out: 'ease-out' },
} as const

/** 🖱️ List Item/ Custom illustration (9005:497914): State Rest/Hover × Selected. 458×70. */
const LIST_ITEM_CUSTOM_ILLUSTRATION = {
  padding: 16,
  /** The 1px inside stroke is included in the layout, so it adds to the padding. */
  stroke: 1,
  gap: 14,
  radius: 16,
  textGap: 12,
  titleGap: 10,
  slot: {
    width: 47.2,
    height: 36,
    radius: 10.06,
    stroke: 0.387,
    strokeColour: 'text-light',
    icon: 'sparkles-solid',
    iconColour: 'text-secondary',
  },
  title: { style: 'Body/L/Semibold', colour: 'text-primary' },
  sub: { style: 'Body/S/Regular', colour: 'text-secondary' },
  tag: { color: 'orange', size: 'xs', weight: 'medium', label: 'Coming soon' },
  rest: { bg: 'bg-transparent-lighter', stroke: null },
  hover: { bg: LIST_ITEM_HOVER, stroke: null },
  selected: { bg: 'bg-secondary', stroke: 'border-blue-accent' },
  'selected-hover': { bg: 'bg-transparent-blue-accent-light', stroke: 'border-blue-accent' },
  motion: 'instant',
} as const

// Figma oddities, kept:
// - Disabled rows aren't faded: Default and With icon turn the text and icon
//   text/Tetiary (spelt that way); danger rows turn color/red/9. Only the
//   Content subcomponent's own Disabled state uses 30% opacity.
// - Hover keeps the main text text/Secondary; only the icon darkens.
// - With icon's trailing no-symbol icon stays text/light in every state, and
//   its hover leaves with "Ease in" (Default and Selected leave with Ease out).
// - Default's leave easing is mixed in Figma (two Ease out, two Ease in).
// - Selected keeps 8px right padding at 24px; Default 6, With icon 5, Button 1.
// - Button: one button uses the "light" IconButton, two or three the
//   "light-w-hover" one. There is no disabled state.
// - Toggle has no hover and no motion.
// - Radio selection's radio stays in its Rest look in the Disabled row, and
//   the main text stays text/primary there.
// - Picker's disabled title switches to Body/M/Regular 13.8px (the others are
//   Body/xS/SemiBold 12px), so that card is 1px taller. The selected icon is
//   text/input/focus-selected horizontally but text/blue-accent vertically
//   (same colour).
// - Radio selection and Location are one Figma set (Inline and Top); the code
//   keeps both names.
//
// - Prod's number stays text/Secondary when the row is disabled, and Prod's
//   title row is 12px tall though its text is 10px (it holds a 12px check).
// - Prod's and Radio selection's check marks stay green when the row is
//   disabled.
// - Custom illustration has no disabled state and changes state instantly.
//
// Not in Figma, kept in code:
// - Disabled for Button, Toggle and Multi-select rows.
// - A selected Default row (aria-selected) shows its main text text/primary,
//   used by the Selection dropdown.
// - Default's leadingVisual slot (flags).

export {
  LIST_ITEM_BUTTON,
  LIST_ITEM_CONTENT,
  LIST_ITEM_CUSTOM_ILLUSTRATION,
  LIST_ITEM_DEFAULT,
  LIST_ITEM_HOVER,
  LIST_ITEM_MULTI_SELECT,
  LIST_ITEM_PICKER,
  LIST_ITEM_PROD,
  LIST_ITEM_RADIO,
  LIST_ITEM_SELECTED,
  LIST_ITEM_SIZES,
  LIST_ITEM_TOGGLE,
  LIST_ITEM_WITH_ICON,
}
export type { ListItemSize }
