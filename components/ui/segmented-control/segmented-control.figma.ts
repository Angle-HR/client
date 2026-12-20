// Segmented control, copied from Figma (Open HR, Components page, section
// "Forms&Inputs"), read 29 Nov 2026:
// - Inputs/SegmentedControl 🎛️, node 9863:63492: 14 variants.
//   "#️⃣ Number of control" 2 | 3, "With Divider ?" No | Yes, "State"
//   1 | 2 | 3 = which option is selected, and "Toggle On" Yes | No (added in
//   Figma by 10 Dec 2026; only the 2-option variants have a Yes, and it's the
//   default).
// - Inputs/SegmentedControl-items, node 9863:63447: 4 variants, State
//   Rest | Hover × Selected No | yes, plus a "Show #️⃣ Counter" boolean.
// - The counter is Tab/.Subcomponents/counter (10046:348910), the same one
//   tabs use (TAB_COUNTER in tabs.figma.ts).
// - Dividers are the Divider component (3962:62431) at 1px, Padded, turned
//   90° so they stand upright.
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/segmented-control-figma.test.tsx check the code
// against this.

type SegmentedItemFigmaState = 'rest' | 'hover' | 'selected' | 'selectedHover'

/** Figma's variant names for the four item states. */
const SEGMENTED_ITEM_FIGMA_NAMES: Record<SegmentedItemFigmaState, string> = {
  rest: 'Rest',
  hover: 'Hover',
  selected: 'Rest, selected',
  selectedHover: 'Hover, selected',
}

/**
 * The track: 2px padding all round (Spacing/padding/xs-2px), 5px corners
 * (Spacing/radius/sm-5px), no gap, hugs its options, clips its content.
 * 26px tall round the 22px items. Fill bg/Transparent/light (black 4%,
 * white 6% dark), except with 2 options, Toggle On = Yes and the second
 * selected (State 2): bg/Transparent/blue-accent light (blue 10%, 20% dark).
 * With Toggle On = No, or 3 options, the track is grey whichever is selected.
 * Toggle On changes nothing else. Figma's designs use Toggle On = No for plain
 * choices such as "Emails / Events" and "Phone call / Interview / Internal
 * meeting".
 */
const SEGMENTED_CONTROL = {
  height: 26,
  padding: 2,
  radius: 5,
  gap: 0,
  bg: {
    default: 'bg-transparent-light',
    twoOptionsSecondSelected: 'bg-transparent-blue-accent-light',
  },
  clip: true,
  /** Figma draws 2 or 3 options. */
  options: [2, 3],
  /** "Toggle On": the blue second-option track, on by default. */
  toggleOn: { default: true },
} as const

/**
 * "With Divider ? = Yes": a 1px Padded Divider between each pair of options,
 * turned upright. Its box is 4px wide (2px each side of the line) and 12px
 * tall, centred on the track, so it adds 4px per gap: 2 options are 92px
 * wide instead of 88, 3 are 138 instead of 130. border/notification (black
 * 6%, white 6% dark), a centred stroke. The dividers stay next to the
 * selected option too.
 */
const SEGMENTED_DIVIDER = {
  width: 1,
  padded: true,
  box: { width: 4, height: 12 },
  token: 'border-notification',
} as const

/**
 * One option (Inputs/SegmentedControl-items). Figma: padding 6 top and
 * bottom, 8 each side, 4px gap, 4px corners, and a 0.5px inside stroke that
 * counts in the layout ("Include stroke in layout" is on). So the label sits
 * 6.5px from the top and 8.5px from each side: 22px tall round the 9px
 * cap-height label, 42px wide for "Text". Hugs its label. Label and counter
 * are centred on each other.
 */
const SEGMENTED_ITEM_LAYOUT = {
  height: 22,
  padding: { y: 6, x: 8 },
  /** The 0.5px stroke, counted in the layout on top of the padding. */
  stroke: 0.5,
  gap: 4,
  radius: 4,
  align: 'center',
} as const

/** Label: Inter/Body/xS/Medium, 12/19.2, trimmed to cap height (9px). */
const SEGMENTED_ITEM_LABEL = {
  style: 'Inter/Body/xS/Medium',
  size: 12,
  lineHeight: 19.2,
  weight: 500,
} as const

interface SegmentedItemStateSpec {
  /** Fill, or transparent. */
  bg: string
  /** The 0.5px inside stroke, or null when it's Figma's transparent "non". */
  stroke: string | null
  /** Effect style general shadow/x-small (0 0.5px 1px black 8%), or none. */
  shadow: 'shadow-slots-xsmall' | null
  label: string
}

/**
 * Every state. Figma's rest stroke is bound to "non" (white at 0%), so only
 * Hover, selected shows one. The unselected Rest fill is bg/secondary but
 * hidden, so it has no fill. Text colours are text/Secondary (#666, #b3b3b3
 * dark) and text/primary (#333, #ebebeb). bg/secondary is #fff, #171717 dark.
 */
const SEGMENTED_ITEM_STATES: Record<SegmentedItemFigmaState, SegmentedItemStateSpec> = {
  rest: { bg: 'transparent', stroke: null, shadow: null, label: 'text-secondary' },
  hover: { bg: 'bg-transparent-lighter', stroke: null, shadow: null, label: 'text-primary' },
  selected: {
    bg: 'bg-secondary',
    stroke: null,
    shadow: 'shadow-slots-xsmall',
    label: 'text-primary',
  },
  selectedHover: {
    bg: 'bg-secondary',
    stroke: 'border-transparent-medium',
    shadow: 'shadow-slots-xsmall',
    label: 'text-primary',
  },
}

/**
 * Prototype:
 * - Hover in and out, on every option: instant.
 * - Click an unselected option: 2 options instant; 3 options Smart animate
 *   10ms Ease in. Nothing slides in Figma: Smart animate matches each option
 *   to itself, so only fills and colours change.
 * - Clicking the selected option does nothing.
 *
 * Not in Figma (asked for on 29 Nov 2026): the raised look is one box that
 * slides to the clicked option, 250ms on a strong ease-in-out
 * (cubic-bezier(0.77, 0, 0.175, 1)), with the dark labels revealed by a copy
 * clipped to the box and the track's colour fading with it. Keyboard changes,
 * the first placement, resizes and reduced motion jump instead. Hover stays
 * instant.
 */
const SEGMENTED_MOTION = {
  hover: { ms: 0 },
  select: { two: { ms: 0 }, three: { ms: 10, easing: 'ease-in' } },
  code: {
    slide: { ms: 250, easing: 'cubic-bezier(0.77,0,0.175,1)' },
    keyboard: { ms: 0 },
    reducedMotion: { ms: 0 },
  },
} as const

/** Light and dark values Figma resolves to (the code tokens match, checked 29 Nov 2026). */
const SEGMENTED_COLOURS = {
  'bg-transparent-light': ['#000000 4%', '#ffffff 6%'],
  'bg-transparent-blue-accent-light': ['#3e63dd 10%', '#3e63dd 20%'],
  'bg-transparent-lighter': ['#000000 2%', '#ffffff 3%'],
  'bg-secondary': ['#ffffff', '#171717'],
  'border-transparent-medium': ['#000000 8%', '#ffffff 10%'],
  'border-notification': ['#000000 6%', '#ffffff 6%'],
  'text-primary': ['#333333', '#ebebeb'],
  'text-secondary': ['#666666', '#b3b3b3'],
  'text-tertiary': ['#999999', '#818181'],
} as const

export {
  SEGMENTED_COLOURS,
  SEGMENTED_CONTROL,
  SEGMENTED_DIVIDER,
  SEGMENTED_ITEM_FIGMA_NAMES,
  SEGMENTED_ITEM_LABEL,
  SEGMENTED_ITEM_LAYOUT,
  SEGMENTED_ITEM_STATES,
  SEGMENTED_MOTION,
}
export type { SegmentedItemFigmaState, SegmentedItemStateSpec }
