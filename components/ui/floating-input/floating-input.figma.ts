// Floating Input, copied from Figma (Open HR, Components page, section
// "Forms&Inputs"), read 29 Nov 2026:
// - Inputs/Floating Input ↕️, node 7499:174620: one component, the panel that
//   menus, pickers and filters open in. Booleans show its parts: Show Header,
//   Show Sub-Header, ✨ Input (the search), ✨ ITEM 0–3 (sections), scrollbar,
//   and More ?? (the bottom fade).
// - Inputs/.Subcomponents/Floating Input Search, node 7344:180917: 56 variants,
//   🏗️ Size Small | Medium × State (7) × With Button × Hover Border.
// - Inputs/.Subcomponents/Floating Input Section, node 7408:171189: "with
//   border" yes | no, a Show Title boolean and a Slot for list items.
// - Inputs/.Subcomponents/Floating Sub-Header, node 8006:334025: 8 variants,
//   With Icon × Underline × Size.
// - Inputs/.Subcomponents/Header, node 8006:334140: 6 variants, ↔️ Navigation
//   None | Back | Close × Size Large | Small, plus Show Icon and Show Button.
// - Inputs/.Subcomponents/Caret, node 8342:539693: the blinking caret.
// - The scrollbar is 🖱️ List Item/.Subcomponents/scrollbar (list/scrollbar.figma.ts)
//   and the fade is Slots/Scrolling-list-item (SLOTS_FADE in slots.figma.ts).
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/floating-input-figma.test.tsx check the code
// against this.

/**
 * The panel. 246 wide (fixed; Figma's 205 instances range from 139 to 718),
 * hugs its height. Padding 1 top and sides, 5 at the bottom, no gap. Corners
 * 10 at the top and 12 at the bottom. Fill bg/light, a 0.5px inside stroke in
 * border/Transparent/medium that takes no layout space, effect style general
 * shadow/small (0 2px 4px black 8%, 0 0 4px black 2%). Clips its content.
 * Children, top to bottom: Header, Sub-Header, Search, then the sections.
 */
const FLOATING_PANEL = {
  width: 246,
  padding: { top: 1, right: 1, bottom: 5, left: 1 },
  gap: 0,
  radius: { top: 10, bottom: 12 },
  bg: 'bg-light',
  stroke: { width: 0.5, token: 'border-transparent-medium', inLayout: false },
  shadow: 'shadow-slots-small',
  clip: true,
} as const

/**
 * The sections sit in "section-wrapper", stacked with no gap. With
 * "scrollbar" on, the 12px scrollbar sits over the wrapper's right edge, full
 * height. "More ??" shows the bottom fade (Scrolling-list-item, Direction
 * Buttom), absolute, stretched across the panel and pinned to its bottom.
 */
const FLOATING_SCROLL = {
  scrollbarWidth: 12,
  fade: { edge: 'bottom', height: 28, instanceHeight: 34.47 },
} as const

type FloatingSectionBorder = 'yes' | 'no'

/**
 * A section: 4px padding on top, then its title (a Sub-Header, Medium with a
 * border and Small without) and the Slot of list items. The Slot is padded 4px
 * each side; inside the Floating Input it has a 2px gap (the component's own
 * Slot has none). "with border=yes" adds a 1px bottom border in
 * border/Transparent/light, counted in the layout.
 *
 * Not in Figma: a bordered section also has 4px padding at the bottom. Figma
 * has none, so a hovered last row touched the line; the user asked for a gap
 * (2026-12-08), the same 4px as above the first row.
 */
const FLOATING_SECTION: Record<
  FloatingSectionBorder,
  {
    paddingTop: number
    paddingBottom: number
    titleSize: FloatingSubHeaderSize
    border: string | null
  }
> = {
  no: { paddingTop: 4, paddingBottom: 0, titleSize: 'small', border: null },
  yes: {
    paddingTop: 4,
    paddingBottom: 4,
    titleSize: 'medium',
    border: 'border-transparent-light',
  },
}

const FLOATING_SECTION_SLOT = { paddingX: 4, gap: 2, componentGap: 0 } as const

type FloatingSubHeaderSize = 'small' | 'medium'

/**
 * Sub-Header: a section title. Fills the width, padding 7 top and bottom
 * (Small) or 10 (Medium), 8 right, 10 left, 10px gap. Title Inter/Caption/S/
 * Medium (10px), text/Tetiary, trimmed to cap height (7px), one line with an
 * ellipsis. Small is 21px tall, Medium 27. With Icon adds a 10px chevron-down
 * (Outline) in text/light at the right, which makes the row 3px taller (24 and
 * 30). Underline adds a 1px bottom border in border/Transparent/light, counted
 * in the layout.
 */
const FLOATING_SUB_HEADER = {
  padding: { small: [7, 8, 7, 10], medium: [10, 8, 10, 10] },
  height: { small: 21, medium: 27 },
  gap: 10,
  title: { style: 'Inter/Caption/S/Medium', size: 10, weight: 500, colour: 'text-tertiary' },
  icon: { size: 10, name: 'chevron-down-outline', colour: 'text-light' },
  underline: 'border-transparent-light',
} as const

type FloatingHeaderNavigation = 'none' | 'back' | 'close'
type FloatingHeaderSize = 'large' | 'small'

/**
 * Header: the panel's title bar. Fills the width, 1px bottom border in
 * border/Transparent/light counted in the layout, title one line with an
 * ellipsis, trimmed to cap height.
 * - Large: min height 32. Padding 4 all round, 8 on the left without a
 *   navigation button; 4px gap. Title Inter/Body/S/Medium (13px), text/primary.
 * - Small: min height 29. Padding 4/4/4/8 without navigation, 2 all round with
 *   it; gap 4, or 2 with navigation. Title Inter/Body/xS/Medium (12px),
 *   text/Secondary.
 * - Back and Close: a 24px IconButton (light-w-hover) first, holding
 *   chevron-left or x-mark, Outline at Large and Solid at Small, in
 *   text/Tetiary.
 * - Show Icon: a 16px icon before the title. Show Button: a 24px IconButton
 *   (light-w-hover) after it. Both are off by default.
 */
const FLOATING_HEADER = {
  large: {
    minHeight: 32,
    padding: { none: [4, 4, 4, 8], nav: [4, 4, 4, 4] },
    gap: { none: 4, nav: 4 },
    title: { style: 'Inter/Body/S/Medium', size: 13, weight: 500, colour: 'text-primary' },
    navIcon: 'outline',
  },
  small: {
    minHeight: 29,
    padding: { none: [4, 4, 4, 8], nav: [2, 2, 2, 2] },
    gap: { none: 4, nav: 2 },
    title: { style: 'Inter/Body/xS/Medium', size: 12, weight: 500, colour: 'text-secondary' },
    navIcon: 'solid',
  },
  border: 'border-transparent-light',
  navButton: { size: 24, variant: 'light-w-hover', icon: 14, colour: 'text-tertiary' },
  icon: 16,
} as const

const FLOATING_HEADER_NAV_ICONS: Record<Exclude<FloatingHeaderNavigation, 'none'>, string> = {
  back: 'chevron-left',
  close: 'x-mark',
}

type FloatingSearchSize = 'medium' | 'small'
type FloatingSearchState =
  | 'rest'
  | 'hover'
  | 'clicked'
  | 'filled'
  | 'error'
  | 'filledChip'
  | 'focus'

/** Figma's variant names for the seven states. */
const FLOATING_SEARCH_FIGMA_NAMES: Record<FloatingSearchState, string> = {
  rest: 'Rest',
  hover: 'Hover',
  clicked: 'Clicked',
  filled: 'Filled',
  error: 'Error',
  filledChip: 'Filled-Chip',
  focus: 'Focus',
}

/**
 * Search layout. 156 wide in the set, filling the panel inside it. Medium is
 * 32 tall with 8px each side; Small 24 with 4. Inside the Floating Input
 * Figma stretches the Medium search to 36. A 1px bottom border, inside and
 * not counted in the layout. Gap 2. A 14px magnifying-glass (Outline) first
 * ("Show Prefix Icon", on by default), then the text frame (2px each side, 3
 * top and bottom) holding the text, trimmed to cap height, and the caret.
 * "With Button = Yes" adds a 24px tertiary IconButton at the end. Its icon is
 * a placeholder magnifying-glass (Solid).
 */
const FLOATING_SEARCH_LAYOUT = {
  medium: { height: 32, paddingX: 8, text: { style: 'Inter/Body/M/Regular', size: 13.8 } },
  small: { height: 24, paddingX: 4, text: { style: 'Inter/Body/S/Regular', size: 13 } },
  inPanelHeight: 36,
  gap: 2,
  border: { width: 1, side: 'bottom', inLayout: false },
  prefixIcon: { size: 14, name: 'magnifying-glass-outline' },
  textFrame: { paddingX: 2, paddingY: 3 },
  button: { size: 24, variant: 'tertiary' },
  chips: { paddingX: 2, gap: 2, tag: { size: 'xs', color: 'green' } },
} as const

interface FloatingSearchStateSpec {
  /** The bottom border, or null for Figma's transparent "non". */
  border: string | null
  /** The prefix icon. */
  icon: string
  /** The text, or the placeholder when empty. */
  text: string
  /** Whether Figma draws the caret. */
  caret: boolean
  /** Figma's Focus shows the text selected on this fill. */
  selection?: string
}

/**
 * Every state, "Hover Border = No". Text colours: text/primary (#333, #ebebeb
 * dark), text/Secondary (#666, #b3b3b3), text/Tetiary (#999, #818181),
 * text/light (#b3b3b3, #666), text/Error (#e5484d).
 */
const FLOATING_SEARCH_STATES: Record<FloatingSearchState, FloatingSearchStateSpec> = {
  rest: {
    border: 'border-transparent-light',
    icon: 'text-light',
    text: 'text-tertiary',
    caret: true,
  },
  hover: {
    border: 'border-transparent-light',
    icon: 'text-secondary',
    text: 'text-primary',
    caret: true,
  },
  clicked: {
    border: 'border-transparent-medium',
    icon: 'text-secondary',
    text: 'text-tertiary',
    caret: true,
  },
  filled: {
    border: 'border-transparent-light',
    icon: 'text-secondary',
    text: 'text-primary',
    caret: false,
  },
  error: { border: 'border-input-error', icon: 'text-secondary', text: 'text-error', caret: false },
  filledChip: {
    border: 'border-transparent-light',
    icon: 'text-secondary',
    text: 'text-primary',
    caret: false,
  },
  focus: {
    border: 'border-transparent-light',
    icon: 'text-primary',
    text: 'text-primary',
    caret: false,
    selection: 'bg-transparent-blue-accent-medium',
  },
}

/**
 * "Hover Border = Yes": the border is "non" (white at 0%) at rest and when
 * filled, and shows only on hover, click, focus and error. The icon is
 * text/Tetiary instead of text/Secondary, and hover leaves the placeholder
 * grey.
 */
const FLOATING_SEARCH_STATES_HOVER_BORDER: Record<FloatingSearchState, FloatingSearchStateSpec> = {
  rest: { border: null, icon: 'text-light', text: 'text-tertiary', caret: true },
  hover: {
    border: 'border-transparent-light',
    icon: 'text-tertiary',
    text: 'text-tertiary',
    caret: true,
  },
  clicked: {
    border: 'border-transparent-medium',
    icon: 'text-tertiary',
    text: 'text-tertiary',
    caret: true,
  },
  filled: { border: null, icon: 'text-tertiary', text: 'text-primary', caret: false },
  error: { border: 'border-input-error', icon: 'text-tertiary', text: 'text-error', caret: false },
  filledChip: { border: null, icon: 'text-tertiary', text: 'text-primary', caret: false },
  focus: {
    border: 'border-transparent-light',
    icon: 'text-primary',
    text: 'text-primary',
    caret: false,
    selection: 'bg-transparent-blue-accent-medium',
  },
}

/**
 * Figma oddities, copied: two cells of the 56 differ from their neighbours.
 * - Small, Clicked, Hover Border = Yes: the icon is text/Secondary (Medium's
 *   is text/Tetiary).
 * - Small, Clicked, With Button = Yes, Hover Border = No: the placeholder is
 *   text/primary (every other Clicked placeholder is text/Tetiary).
 */
const FLOATING_SEARCH_ODDITIES = {
  smallClickedHoverBorderIcon: 'text-secondary',
  smallClickedButtonText: 'text-primary',
} as const

/**
 * The caret: a 1px line, 15px tall in a 16px box, round caps, in
 * text/blue-light (#849dff in both themes, the primitive blue/9). It blinks:
 * shown 400ms, then hidden at once; hidden 400ms, then back with Smart
 * animate 30ms Ease out. "Show Caret" is on by default, and Figma draws it in
 * Rest, Hover and Clicked.
 *
 * Not in Figma: the code draws it 1.5px wide (`codeWidth`), asked for on
 * 29 Nov 2026 to make it easier to see.
 */
const FLOATING_CARET = {
  width: 1,
  codeWidth: 1.5,
  height: 15,
  colour: 'color-blue-9',
  figmaToken: 'text/blue-light',
  blink: { on: 400, off: 400, fadeIn: { ms: 30, easing: 'ease-out' } },
} as const

/**
 * The search inside a panel: 53 of the 56 Floating Input instances that show
 * a search hold it at Medium / Clicked (2 Hover, 1 Filled), and so does the
 * main component. So in the panel it's always Clicked (or Error), with focus.
 */
const FLOATING_PANEL_SEARCH = { state: 'clicked' } as const

/**
 * Prototype, on the search: mouse enter Rest → Hover, mouse leave back, click
 * Hover → Clicked, mouse leave Clicked → Rest. All instant. Nothing else in
 * the panel has a prototype.
 */
const FLOATING_MOTION = {
  searchHover: { ms: 0 },
  searchClick: { ms: 0 },
} as const

/** Light and dark values Figma resolves to (the code tokens match, checked 29 Nov 2026). */
const FLOATING_COLOURS = {
  'bg-light': ['#ffffff', '#222222'],
  'border-transparent-medium': ['#000000 8%', '#ffffff 10%'],
  'border-transparent-light': ['#000000 4%', '#ffffff 6%'],
  'border-input-error': ['#ffe5e5', '#481a1d'],
  'bg-transparent-blue-accent-medium': ['#3e63dd 20%', '#3e63dd 30%'],
  'text-primary': ['#333333', '#ebebeb'],
  'text-secondary': ['#666666', '#b3b3b3'],
  'text-tertiary': ['#999999', '#818181'],
  'text-light': ['#b3b3b3', '#666666'],
  'text-error': ['#e5484d', '#e5484d'],
  'color-blue-9': ['#849dff', '#849dff'],
} as const

export {
  FLOATING_CARET,
  FLOATING_COLOURS,
  FLOATING_HEADER,
  FLOATING_HEADER_NAV_ICONS,
  FLOATING_MOTION,
  FLOATING_PANEL,
  FLOATING_PANEL_SEARCH,
  FLOATING_SCROLL,
  FLOATING_SEARCH_FIGMA_NAMES,
  FLOATING_SEARCH_LAYOUT,
  FLOATING_SEARCH_ODDITIES,
  FLOATING_SEARCH_STATES,
  FLOATING_SEARCH_STATES_HOVER_BORDER,
  FLOATING_SECTION,
  FLOATING_SECTION_SLOT,
  FLOATING_SUB_HEADER,
}
export type {
  FloatingHeaderNavigation,
  FloatingHeaderSize,
  FloatingSearchSize,
  FloatingSearchState,
  FloatingSearchStateSpec,
  FloatingSectionBorder,
  FloatingSubHeaderSize,
}
