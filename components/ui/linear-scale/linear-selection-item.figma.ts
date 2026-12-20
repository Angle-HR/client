// Linear selection items, copied from Figma (Open HR, Components page, section
// "Selection Controls", Selection Controls/🪢 Linear selection items,
// 4854:36844), read 30 Nov 2026: 5 variants. state Place-holder | Hover |
// Active/Pressed | Disabled × live no | yes (only Active/Pressed has
// live = yes). One text property, "✏️ input Text" (default "2").
// In use: a linear scale question in Inputs/Form blocks 🧱 (5402:57613), ten
// items 1 to 10 in a row, 4px apart, both on the website (Live on the website
// = yes: 6 in Hover, 7 in Active/Pressed, the chosen answer) and in the
// builder's preview (= no). Nothing in the file uses live = yes or Disabled.
// Values are the token names Figma binds, as CSS variable suffixes (Figma's
// bg/input/place-holder is --bg-input-placeholder in code). Tests in
// components/ui/__tests__/linear-scale-figma.test.tsx check the code.

type LinearSelectionState = 'rest' | 'hover' | 'active' | 'disabled'

/**
 * The item: a fixed 34 × 36px box, 8px corners, no padding, its text centred
 * both ways, clips. A 0.5px inside stroke (1px with live = yes).
 * Text: Inter/Body/L/Medium, 14px / 21px, weight 500, trimmed to cap height,
 * text/primary in every state (Disabled too).
 */
const LINEAR_SELECTION_BOX = {
  width: 34,
  height: 36,
  radius: 8,
  stroke: 0.5,
  liveStroke: 1,
  font: 'Inter/Body/L/Medium',
  fontSize: 14,
  fontWeight: 500,
  text: 'text-primary',
} as const

interface LinearSelectionStateSpec {
  /** Figma's name for the state. */
  figma: string
  bg: string
  stroke: string
  /** general shadow/x-small: y 0.5, blur 1, black 8% (--shadow-slots-xsmall in code). */
  shadow: boolean
}

/**
 * - Place-holder (rest): bg/input/place-holder and border/input/place-holder.
 * - Hover: bg/secondary, border/Transparent/medium and the x-small shadow.
 * - Active/Pressed: bg/input/focus, border/blue-accent and the shadow. On the
 *   website it's the chosen answer.
 * - Disabled: bg/input/disabled and border/input/disabled; the text stays
 *   text/primary at full strength.
 */
const LINEAR_SELECTION_STATES: Record<LinearSelectionState, LinearSelectionStateSpec> = {
  rest: {
    figma: 'Place-holder',
    bg: 'bg-input-placeholder',
    stroke: 'border-input-placeholder',
    shadow: false,
  },
  hover: { figma: 'Hover', bg: 'bg-secondary', stroke: 'border-transparent-medium', shadow: true },
  active: {
    figma: 'Active/Pressed',
    bg: 'bg-input-focus',
    stroke: 'border-blue-accent',
    shadow: true,
  },
  disabled: {
    figma: 'Disabled',
    bg: 'bg-input-disabled',
    stroke: 'border-input-disabled',
    shadow: false,
  },
}

/** The x-small shadow, as code's CSS variable. */
const LINEAR_SELECTION_SHADOW = 'shadow-slots-xsmall'

/**
 * Prototype, all Dissolve: Place-holder → Hover on mouse enter, 100ms Ease in;
 * back on mouse leave, 100ms Ease out; Hover → Active/Pressed on click, 100ms
 * Ease out.
 * Figma oddities: Active/Pressed (live no and yes) goes back to Place-holder on
 * mouse leave, so the prototype forgets the answer; and a click on
 * Active/Pressed (live = no) goes to "OTP/Filled" (4854:36849), a layer outside
 * the set, left over from the OTP input. Here the answer stays chosen.
 */
const LINEAR_SELECTION_MOTION = {
  hover: { duration: 100, easing: 'ease-figma-in' },
  leave: { duration: 100, easing: 'ease-figma-out' },
  select: { duration: 100, easing: 'ease-figma-out' },
} as const

/** Form blocks: ten items, 1 to 10, in a row 4px apart (376px wide). */
const LINEAR_SCALE_ROW = { gap: 4, min: 1, max: 10 } as const

/** Figma's values, light and dark. */
const LINEAR_SELECTION_COLOURS: Record<string, readonly [string, string]> = {
  'bg-input-placeholder': ['#fafafa', '#1d1d1d'],
  'border-input-placeholder': ['#f1f1f1', '#222222'],
  'bg-secondary': ['#ffffff', '#171717'],
  'border-transparent-medium': ['#000000 8%', '#ffffff 10%'],
  'bg-input-focus': ['#fafafa', '#1d1d1d'],
  'border-blue-accent': ['#3e63dd', '#3e63dd'],
  'bg-input-disabled': ['#f1f1f1', '#222222'],
  'border-input-disabled': ['#f1f1f1', '#222222'],
  'text-primary': ['#333333', '#ebebeb'],
}

export {
  LINEAR_SCALE_ROW,
  LINEAR_SELECTION_BOX,
  LINEAR_SELECTION_COLOURS,
  LINEAR_SELECTION_MOTION,
  LINEAR_SELECTION_SHADOW,
  LINEAR_SELECTION_STATES,
}
export type { LinearSelectionState, LinearSelectionStateSpec }
