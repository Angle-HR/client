// Tool tip, copied from Figma (Open HR, Components page, "Tool tip",
// 9233:462982), read 30 Nov 2026: 8 variants, Size Small | Large × Direction
// Left 👈 | Right 👉 | Top👆 | Down 👇 (the way the arrow points). No
// prototype motion. Set description: "The box and its arrow are one shape,
// drawn from the Union at 11659:473530: Background holds Shape, a union of Box
// (stretches with the label) and Arrow (5.69px deep, curving into the edge).
// One 0.5px inside stroke in border/Transparent/light runs round both. Small is
// 22px tall. The shadow is general shadow/small on the root."
// In use: Side-bar/Item's closed rail (Small, Left), Button/⦿ IconButton's
// "Show Tooltip" (Small, Down, above the button), and Large, Top in a Job
// creation exploration. Values are the token names Figma binds, as CSS
// variable suffixes. Tests in components/ui/__tests__/tooltip-figma.test.tsx.

type TooltipSize = 'small' | 'large'
/** Which way the arrow points: Figma's Left 👈, Right 👉, Top👆 and Down 👇. */
type TooltipDirection = 'left' | 'right' | 'top' | 'down'

/** Figma's names for each direction. */
const TOOLTIP_DIRECTIONS: Record<TooltipDirection, string> = {
  left: 'Left 👈',
  right: 'Right 👉',
  top: 'Top👆',
  down: 'Down 👇',
}

/**
 * Small: one label. A row, padding 6 top and bottom (Spacing/padding/sm-6px),
 * 8 each side (sm-8px), at least 22px tall, the label centred. 6px corners
 * (Spacing/radius/sm-6px). Inter/Body/S/Medium, 13px, trimmed to cap height,
 * text/inverted-white, on one line.
 * Large: a title over a sub-text. A column, padding 10 all round
 * (Spacing/padding/lg-10px), 10px apart (Spacing/gap/lg-10px), 12px corners
 * (Spacing/radius/lg-12px). Title: Inter/Body/xS/Medium, 12px,
 * text/inverted-white, filling the width (so it wraps to the sub-text's
 * width). Sub-text: Inter/Body/xS/Regular, 12px, text/Tetiary, hugging.
 * Both trimmed to cap height.
 */
const TOOLTIP_SIZES = {
  small: {
    figma: 'Small',
    minHeight: 22,
    paddingX: 8,
    paddingY: 6,
    radius: 6,
    label: {
      style: 'Inter/Body/S/Medium',
      fontSize: 13,
      lineHeight: 19.5,
      weight: 500,
      token: 'text-inverted',
    },
  },
  large: {
    figma: 'Large',
    padding: 10,
    gap: 10,
    radius: 12,
    title: {
      style: 'Inter/Body/xS/Medium',
      fontSize: 12,
      lineHeight: 19.2,
      weight: 500,
      token: 'text-inverted',
    },
    subText: {
      style: 'Inter/Body/xS/Regular',
      fontSize: 12,
      lineHeight: 19.2,
      weight: 400,
      token: 'text-tertiary',
    },
  },
} as const

/**
 * The shape: bg/black, a 0.5px inside stroke in border/Transparent/light,
 * mitred, round the box and the arrow together. general shadow/small on the
 * whole shape: 0 2 4 black 8%, then 0 0 4 black 2%.
 */
const TOOLTIP_SHAPE = {
  fill: 'bg-black',
  stroke: { token: 'border-transparent-light', weight: 0.5, align: 'inside', join: 'miter' },
  shadow: ['0_2px_4px_#00000014', '0_0_4px_#00000005'],
  /** How far the arrow's tip reaches past the box's edge. */
  arrowDepth: 5.69336,
} as const

/**
 * Figma's outlines (the Shape's fill geometry), each for its variant's own
 * box: Small 66 × 22, Large 72 × 48. The arrow's tip is at the start of the
 * frame on its side. Tests draw the code's outline at the same size and
 * compare the two.
 */
const TOOLTIP_FIGMA_OUTLINES: Record<
  `${TooltipSize}-${TooltipDirection}`,
  { box: readonly [number, number]; d: string }
> = {
  'small-left': {
    box: [66, 22],
    d: 'M65.6934 0 C69.0071 0 71.6934 2.68629 71.6934 6 L71.6934 16 C71.6934 19.3137 69.0071 22 65.6934 22 L11.6934 22 C8.5265 22 5.93461 19.5464 5.71094 16.4365 L5.70996 16.4365 C5.68916 16.1471 5.67072 15.8538 5.57422 15.5801 C5.3704 15.0021 5.02129 14.4832 4.55762 14.0752 L3.75488 13.3691 C3.48338 13.1302 3.19076 12.9166 2.88086 12.7305 L0 11 L3.34668 8.99023 L4.35742 8.19922 C4.95732 7.72972 5.39312 7.08593 5.60742 6.36133 C5.64252 6.24265 5.6628 6.12091 5.67676 5.99805 L5.70605 5.62793 C5.89823 2.48756 8.50463 9.29936e-08 11.6934 0 L65.6934 0 Z',
  },
  'small-right': {
    box: [66, 22],
    d: 'M60 0 C63.1887 0 65.7951 2.48756 65.9873 5.62793 C66.0024 5.87488 66.0158 6.12407 66.0859 6.36133 C66.3002 7.08593 66.736 7.72972 67.3359 8.19922 L68.3467 8.99023 L71.6934 11 L68.8125 12.7305 C68.5026 12.9166 68.21 13.1302 67.9385 13.3691 L67.1357 14.0752 C66.6721 14.4832 66.323 15.0021 66.1191 15.5801 C66.0226 15.8538 66.0032 16.1471 65.9824 16.4365 C65.7588 19.5464 63.1669 22 60 22 L6 22 C2.68629 22 9.66415e-08 19.3137 0 16 L0 6 C0 2.68629 2.68629 9.66384e-08 6 0 L60 0 Z',
  },
  'small-top': {
    box: [66, 22],
    d: 'M35.0098 3.34668 L35.8008 4.35742 C36.2703 4.95732 36.914 5.39312 37.6387 5.60742 C37.8246 5.66242 38.0181 5.68001 38.2119 5.69336 L60 5.69336 C63.3137 5.69336 66 8.37965 66 11.6934 L66 21.6934 C66 25.0071 63.3137 27.6934 60 27.6934 L6 27.6934 C2.68629 27.6934 9.66415e-08 25.0071 0 21.6934 L0 11.6934 C0 8.37965 2.68629 5.69336 6 5.69336 L27.748 5.69336 C27.9763 5.67497 28.2044 5.65021 28.4199 5.57422 C28.9978 5.37041 29.5168 5.02129 29.9248 4.55762 L30.6309 3.75488 C30.8698 3.48338 31.0833 3.19076 31.2695 2.88086 L33 0 L35.0098 3.34668 Z',
  },
  'small-down': {
    box: [66, 22],
    d: 'M60 0 C63.3137 0 66 2.68629 66 6 L66 16 C66 19.3137 63.3137 22 60 22 L38.252 22 C38.0237 22.0184 37.7956 22.0432 37.5801 22.1191 C37.0021 22.323 36.4832 22.6721 36.0752 23.1357 L35.3691 23.9385 C35.1302 24.21 34.9166 24.5026 34.7305 24.8125 L33 27.6934 L30.9902 24.3467 L30.1992 23.3359 C29.7297 22.736 29.0859 22.3002 28.3613 22.0859 C28.1754 22.0309 27.9819 22.0133 27.7881 22 L6 22 C2.68629 22 9.66415e-08 19.3137 0 16 L0 6 C0 2.68629 2.68629 9.66384e-08 6 0 L60 0 Z',
  },
  'large-left': {
    box: [72, 48],
    d: 'M65.6934 0 C72.3208 7.73109e-07 77.6934 5.37258 77.6934 12 L77.6934 36 C77.6934 42.6274 72.3208 48 65.6934 48 L17.6934 48 C11.0659 48 5.69336 42.6274 5.69336 36 L5.69336 29.252 C5.67497 29.0237 5.65021 28.7956 5.57422 28.5801 C5.3704 28.0021 5.02129 27.4832 4.55762 27.0752 L3.75488 26.3691 C3.48338 26.1302 3.19076 25.9166 2.88086 25.7305 L0 24 L3.34668 21.9902 L4.35742 21.1992 C4.95732 20.7297 5.39312 20.0859 5.60742 19.3613 C5.66242 19.1754 5.68001 18.9819 5.69336 18.7881 L5.69336 12 C5.69336 5.37258 11.0659 1.93277e-07 17.6934 0 L65.6934 0 Z',
  },
  'large-right': {
    box: [72, 48],
    d: 'M60 0 C66.6274 7.73109e-07 72 5.37258 72 12 L72 18.7881 C72.0133 18.9819 72.0309 19.1754 72.0859 19.3613 C72.3002 20.0859 72.736 20.7297 73.3359 21.1992 L74.3467 21.9902 L77.6934 24 L74.8125 25.7305 C74.5026 25.9166 74.21 26.1302 73.9385 26.3691 L73.1357 27.0752 C72.6721 27.4832 72.323 28.0021 72.1191 28.5801 C72.0432 28.7956 72.0184 29.0237 72 29.252 L72 36 C72 42.6274 66.6274 48 60 48 L12 48 C5.37258 48 0 42.6274 0 36 L0 12 C0 5.37258 5.37258 1.93277e-07 12 0 L60 0 Z',
  },
  'large-top': {
    box: [72, 48],
    d: 'M38.0098 3.34668 L38.8008 4.35742 C39.2703 4.95732 39.914 5.39312 40.6387 5.60742 C40.8246 5.66242 41.0181 5.68001 41.2119 5.69336 L60 5.69336 C66.6274 5.69336 72 11.0659 72 17.6934 L72 41.6934 C72 48.3208 66.6274 53.6934 60 53.6934 L12 53.6934 C5.37258 53.6934 0 48.3208 0 41.6934 L0 17.6934 C0 11.0659 5.37258 5.69336 12 5.69336 L30.748 5.69336 C30.9763 5.67497 31.2044 5.65021 31.4199 5.57422 C31.9978 5.37041 32.5168 5.02129 32.9248 4.55762 L33.6309 3.75488 C33.8698 3.48338 34.0833 3.19076 34.2695 2.88086 L36 0 L38.0098 3.34668 Z',
  },
  'large-down': {
    box: [72, 48],
    d: 'M60 0 C66.6274 7.73109e-07 72 5.37258 72 12 L72 36 C72 42.6274 66.6274 48 60 48 L41.252 48 C41.0237 48.0184 40.7956 48.0432 40.5801 48.1191 C40.0021 48.323 39.4832 48.6721 39.0752 49.1357 L38.3691 49.9385 C38.1302 50.21 37.9166 50.5026 37.7305 50.8125 L36 53.6934 L33.9902 50.3467 L33.1992 49.3359 C32.7297 48.736 32.0859 48.3002 31.3613 48.0859 C31.1754 48.0309 30.9819 48.0133 30.7881 48 L12 48 C5.37258 48 0 42.6274 0 36 L0 12 C0 5.37258 5.37258 1.93277e-07 12 0 L60 0 Z',
  },
}

/**
 * Icon Button's "Show Tooltip" (Button/⦿ IconButton 551:37765): Small, Down,
 * centred over the button with the box's bottom 7px above it (the arrow's tip
 * 1.3px above). Only its Hover variants place it there; Pressed, Focus and
 * Disabled have none. Figma has it on Primary, Secondary, Tetiary and
 * light-w-hover at 24 and 32px.
 * Figma oddity, not copied: with Show Tooltip on, Rest shows the tooltip too,
 * 8px down over the button and off centre. Here it shows on hover only.
 */
const ICON_BUTTON_TOOLTIP = { size: 'small', direction: 'down', gap: 7 } as const

/** Figma's values, light and dark. */
const TOOLTIP_COLOURS: Record<string, readonly [string, string]> = {
  'bg-black': ['#171717', '#222222'],
  'border-transparent-light': ['#000000 4%', '#ffffff 6%'],
  'text-inverted': ['#ffffff', '#ffffff'],
  'text-tertiary': ['#999999', '#818181'],
}

export {
  ICON_BUTTON_TOOLTIP,
  TOOLTIP_COLOURS,
  TOOLTIP_DIRECTIONS,
  TOOLTIP_FIGMA_OUTLINES,
  TOOLTIP_SHAPE,
  TOOLTIP_SIZES,
}
export type { TooltipDirection, TooltipSize }
