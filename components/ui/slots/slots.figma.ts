// Slots, copied from Figma (Open HR):
// - 🦄 Slots, node 2406:27187, 10 variants (Padding × Gap × bg × 🌑 shadow),
//   in the 🦄 Slots section (10664:719091).
// - .Subcomponents/Slots/Scrolling-list-item ↕️, node 4983:74482: the top and
//   bottom fades, shown by "↕️ Show scrolling-list-items".
// - The scrollbar is 🖱️ List Item/.Subcomponents/scrollbar (3478:17263),
//   already in list/scrollbar.figma.ts.
// Values are the token names Figma binds. Tests in
// components/ui/__tests__/slots-figma.test.tsx check slots.tsx against this.

type SlotsFigmaShadow = 'x-small' | 'small' | 'medium' | 'large'

/**
 * A white card that holds anything (Figma's SLOT): 0.5px inside stroke,
 * clipped, content stacked vertically and filling the width. Figma's frames
 * are 246 wide and hug their content.
 */
const SLOTS_BASE = {
  strokeWidth: 0.5,
  clip: true,
  slotLayout: 'vertical',
} as const

/**
 * Every variant as Figma has it. "Padding" and "Gap" only ever come in two
 * pairs: 8px horizontal with a 4px gap, and 4px horizontal with no gap.
 */
const SLOTS_VARIANTS = [
  {
    padding: '8px',
    gap: 4,
    bg: 'neutral',
    shadow: 'medium',
    pad: [4, 8, 4, 8],
    radius: 10,
    fill: 'bg-secondary',
    stroke: 'border-light',
  },
  {
    padding: '8px',
    gap: 4,
    bg: 'neutral',
    shadow: 'x-small',
    pad: [4, 8, 4, 8],
    radius: 10,
    fill: 'bg-secondary',
    stroke: 'border-light',
  },
  {
    padding: '8px',
    gap: 4,
    bg: 'neutral',
    shadow: 'large',
    pad: [5, 5, 5, 5],
    radius: 14,
    fill: 'bg-light',
    stroke: 'border-transparent-medium',
  },
  {
    padding: '8px',
    gap: 4,
    bg: 'light',
    shadow: 'medium',
    pad: [4, 8, 4, 8],
    radius: 10,
    fill: 'bg-light',
    stroke: 'border-light',
  },
  {
    padding: '8px',
    gap: 4,
    bg: 'light',
    shadow: 'x-small',
    pad: [4, 8, 4, 8],
    radius: 10,
    fill: 'bg-light',
    stroke: 'border-light',
  },
  {
    padding: '8px',
    gap: 4,
    bg: 'light',
    shadow: 'large',
    pad: [8, 8, 8, 8],
    radius: 14,
    fill: 'bg-light',
    stroke: 'border-transparent-medium',
  },
  {
    padding: '4px',
    gap: 0,
    bg: 'neutral',
    shadow: 'medium',
    pad: [4, 4, 4, 4],
    radius: 10,
    fill: 'bg-secondary',
    stroke: 'border-light',
  },
  {
    padding: '4px',
    gap: 0,
    bg: 'neutral',
    shadow: 'x-small',
    pad: [4, 4, 4, 4],
    radius: 10,
    fill: 'bg-secondary',
    stroke: 'border-light',
  },
  {
    padding: '4px',
    gap: 0,
    bg: 'light',
    shadow: 'small',
    pad: [4, 4, 4, 4],
    radius: 10,
    fill: 'bg-light',
    stroke: 'border-transparent-medium',
  },
  {
    padding: '4px',
    gap: 0,
    bg: 'light',
    shadow: 'x-small',
    pad: [4, 4, 4, 4],
    radius: 10,
    fill: 'bg-light',
    stroke: 'border-transparent-medium',
  },
] as const

/** Figma's "general shadow" effect styles; the code tokens hold the same values. */
const SLOTS_SHADOWS: Record<SlotsFigmaShadow, { token: string; value: string }> = {
  'x-small': { token: 'shadow-slots-xsmall', value: '0 0.5px 1px #00000014' },
  small: { token: 'shadow-slots-small', value: '0 2px 4px #00000014, 0 0 4px #00000005' },
  medium: { token: 'shadow-md', value: '0 4px 8px #0000000f, 0 0 4px #0000000a' },
  large: { token: 'shadow-lg', value: '0 8px 16px #00000014, 0 0 4px #0000000a' },
}

/**
 * The scroll hints: 28px fades across the full width, over the padding and
 * scrollbar, from bg/gradient/inverted-transparent-strong at the edge to
 * …-lighter (white → 1% white; 60% → 2% black in dark). Each has a 10px
 * chevron in text/light, centred, 4px from its outer edge.
 */
// The code fades from the menu's own colour instead of edge/inner (the
// user's call, 29 Dec): in dark mode these end in near-black on dark grey.
const SLOTS_FADE = {
  height: 28,
  edge: 'bg-gradient-inverted-transparent-strong',
  inner: 'bg-gradient-inverted-transparent-lighter',
  icon: {
    size: 10,
    colour: 'text-light',
    inset: 4,
    top: 'chevron-up-outline',
    bottom: 'chevron-down-outline',
  },
} as const

// Figma oddities, kept:
// - Large is always on bg/light, even when bg=Nuetral, and its padding is 5px
//   all round on Nuetral but 8px on Light. Both are 14px corners.
// - Large exists only with Padding=8px horizontal, Gap=4px; Small only with
//   bg=Light and 4px padding.
// - The stroke is border/Transparent/medium for Large and for Light with 4px
//   padding; border/light everywhere else.
// - The stroke paint carries an 8% opacity that equals the variable's own
//   alpha (8% black), so the token is used as it is.
// - "bg=Nuetral" is spelt that way in Figma.
//
// Not in Figma, kept in code:
// - The fade and scrollbar appear only when the content scrolls, and the
//   fade only while there is more below (Figma has on/off switches).
// - Any shadow works with any padding and background.
//
// Left out on request (1 Dec 2026): the top Scrolling-list-item. Only the
// bottom fade and its down chevron are drawn.

export { SLOTS_BASE, SLOTS_FADE, SLOTS_SHADOWS, SLOTS_VARIANTS }
export type { SlotsFigmaShadow }
