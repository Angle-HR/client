// Tabs, copied from Figma (Open HR, page "✅ 1---Job creation Flow Ready for
// Dev", not the Components page):
// - Tab/Tab, node 7229:133362: the jobs bar. 4 variants, "Type" = which of the
//   four tabs is selected (All jobs, Draft, Archieved, Template). Otherwise the
//   variants are identical.
// - Tab/.Subcomponents/Tab-item, node 6774:120348: 4 states (rest, hover,
//   selected/active, on-hover = selected and hovered).
// - Tab/.Subcomponents/counter, node 10046:348910: the "⋅ 12" after the label.
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/tabs-figma.test.tsx check tabs.tsx and tab-item.tsx
// against this.

type TabItemFigmaState = 'rest' | 'hover' | 'selected' | 'selectedHover'

/** Figma's names for the four Tab-item states. */
const TAB_ITEM_FIGMA_NAMES: Record<TabItemFigmaState, string> = {
  rest: 'rest',
  hover: 'hover',
  selected: 'selected/active',
  selectedHover: 'on-hover',
}

/**
 * The bar (Tab/Tab). 1054 wide in Figma; it fills its container in code.
 * A 0.5px bottom stroke inside, and it clips its content. The 37px row sits
 * on the bottom edge (4px above it), so a selected tab's 1px underline covers
 * the hairline.
 */
const TABS_BAR = {
  height: 41,
  stroke: { side: 'bottom', width: 0.5, token: 'border-transparent-medium' },
  clip: true,
  row: { height: 37, justify: 'space-between', align: 'center' },
  /** "stepper-wrapper": the leading slot and the tabs, 7px each side, no gap. */
  start: { paddingX: 7, gap: 0 },
  /** The tabs themselves, 4px apart. */
  tabs: { gap: 4 },
  /** The right-hand actions: 10px each side, 2px apart, centred. */
  end: { paddingX: 10, gap: 2 },
} as const

/**
 * Tab-item layout, the same in every state: 14px top and bottom, 12px each
 * side, so 37px tall with the 9px (cap-height) text. Hugs its content.
 * Label and counter sit 3px apart, bottom-aligned (their baselines line up).
 */
const TAB_ITEM_LAYOUT = {
  height: 37,
  padding: { top: 14, right: 12, bottom: 14, left: 12 },
  /** Gap between the label and the counter. */
  gap: 3,
  align: 'bottom',
  /** Only the top corners round; the bottom two are square. */
  radius: { rest: 10, hover: 8, selected: 10, selectedHover: 8 } satisfies Record<
    TabItemFigmaState,
    number
  >,
} as const

/** Label: Inter/Body/xS/Medium, 12/19.2, trimmed to cap height. */
const TAB_ITEM_LABEL = {
  style: 'Inter/Body/xS/Medium',
  size: 12,
  lineHeight: 19.2,
  weight: 500,
} as const

/**
 * Counter (Tab/.Subcomponents/counter): a "⋅" and the number, both
 * Inter/Caption/M/Regular 11/17.6 trimmed to cap height, 3px apart, centred.
 * The counter component's own number is text/Secondary, but every Tab-item
 * overrides it to text/Tetiary, in every state, selected included.
 */
const TAB_COUNTER = {
  style: 'Inter/Caption/M/Regular',
  size: 11,
  lineHeight: 17.6,
  weight: 400,
  gap: 3,
  /** Figma's "⋅" (U+22C5), 3px wide. Code draws U+00B7, see tab-item.tsx. */
  dot: { char: '⋅', width: 3, colour: 'text-tertiary' },
  number: { colour: 'text-tertiary' },
} as const

interface TabItemStateSpec {
  /** Fill. bg/Transparent/lighter = black 2% / white 3%. */
  bg: string
  /** 1px bottom stroke inside, or none. */
  underline: string | null
  /** Label colour. */
  label: string
}

const TAB_ITEM_STATES: Record<TabItemFigmaState, TabItemStateSpec> = {
  rest: { bg: 'transparent', underline: null, label: 'text-secondary' },
  hover: { bg: 'bg-transparent-lighter', underline: null, label: 'text-primary' },
  selected: {
    bg: 'transparent',
    underline: 'border-selection-controls-rest',
    label: 'text-primary',
  },
  selectedHover: {
    bg: 'bg-transparent-lighter',
    underline: 'border-selection-controls-rest',
    label: 'text-primary',
  },
}

/**
 * Prototype, per Tab-item:
 * - rest → hover on mouse enter: Smart animate 50ms Ease in.
 * - hover → rest on mouse leave: Smart animate 50ms Ease out.
 * - selected → on-hover on mouse enter: Smart animate 300ms Ease out.
 * - on-hover → selected on mouse leave: instant.
 * - hover → selected on click: instant.
 * - on-hover → hover on click: instant. Figma oddity NOT copied: clicking the
 *   selected tab unselects it in the prototype, but a tab bar always has one
 *   tab selected, so clicking it again does nothing in code.
 * Smart animate moves the fill, the label colour and the corner radius.
 * The code takes 100ms, not 300ms, for selected → on-hover, closer to the other
 * tabs' 50ms (the designer, 23 Dec 2026).
 */
const TAB_ITEM_MOTION = {
  hoverIn: { ms: 50, easing: 'ease-in' },
  hoverOut: { ms: 50, easing: 'ease-out' },
  selectedHoverIn: { ms: 100, easing: 'ease-out', figmaMs: 300 },
  selectedHoverOut: { ms: 0 },
  select: { ms: 0 },
} as const

/** Light and dark values Figma resolves to (the code tokens match, checked 28 Nov 2026). */
const TABS_COLOURS = {
  'text-primary': ['#333333', '#ebebeb'],
  'text-secondary': ['#666666', '#b3b3b3'],
  'text-tertiary': ['#999999', '#818181'],
  'border-selection-controls-rest': ['#666666', '#b3b3b3'],
  'bg-transparent-lighter': ['#000000 2%', '#ffffff 3%'],
  'border-transparent-medium': ['#000000 8%', '#ffffff 10%'],
} as const

/**
 * What the jobs page puts in the bar's slots (Tab/Tab instances; not part of
 * the Tabs component itself):
 * - Leading "StepperItem": 10px padding round an 11px list icon in
 *   text/primary, 31×31. It shows the current view.
 * - Trailing: three Text Buttons, 12px, Wrapped = Yes, Underline = Never,
 *   left icons 11px (Filter, Grid view) and 10px (Sort).
 */
const TABS_JOBS_SLOTS = {
  leading: { padding: 10, icon: 11, colour: 'text-primary' },
  trailing: {
    textButton: { size: 'sm', wrapped: true, underline: 'never' },
    icons: { Filter: 11, Sort: 10, 'Grid view': 11 },
  },
} as const

export {
  TAB_COUNTER,
  TAB_ITEM_FIGMA_NAMES,
  TAB_ITEM_LABEL,
  TAB_ITEM_LAYOUT,
  TAB_ITEM_MOTION,
  TAB_ITEM_STATES,
  TABS_BAR,
  TABS_COLOURS,
  TABS_JOBS_SLOTS,
}
export type { TabItemFigmaState, TabItemStateSpec }
