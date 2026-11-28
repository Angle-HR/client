// Notification, Divider and Contact Us, copied from Figma (Open HR, page
// "Components", section "Notification & Divider"):
// - 🔔 Notification, node 703:47157: 18 variants (Padded × With-text ×
//   Plain Text × size × Color). The avatar's dots are instances of it.
// - Divider, node 3962:62431: 16 variants (Width × Double × Dashed × Padded).
// - Contact Us, node 3573:170618: rest and hover.
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/notification-figma.test.tsx check the code.

type NotificationFigmaSize = 'small' | 'medium' | 'large' | 'xlarge'
type NotificationFigmaColour = 'red' | 'grey'

/**
 * The dot: 4, 5, 8 or 11px, 7px corners (so round), with a 0.5px stroke
 * inside in border/notification (black 6%, white 6% in dark).
 */
const NOTIFICATION_DOT: Record<NotificationFigmaSize, number> = {
  small: 4,
  medium: 5,
  large: 8,
  xlarge: 11,
}

/** Figma oddity, kept: Grey fills with a text colour, text/light. */
const NOTIFICATION_FILL: Record<NotificationFigmaColour, string> = {
  red: 'bg-notification',
  grey: 'text-light',
}

const NOTIFICATION_STROKE = { width: 0.5, align: 'inside', token: 'border-notification' } as const

/** Padded: 2px all round the dot. */
const NOTIFICATION_PADDING = 2

/**
 * With text (xLarge, Red only in Figma): a pill 11px tall, 3px each side,
 * the same fill and stroke. The number is Inter/label/Medium 9/14.4, trimmed
 * to cap height (7px), text/inverted-white (white in both themes).
 */
const NOTIFICATION_PILL = {
  height: 11,
  paddingX: 3,
  radius: 7,
  text: { style: 'Inter/label/Medium', size: 9, weight: 500, colour: 'text-inverted' },
} as const

/**
 * Plain text (xLarge, Grey only in Figma): just the number, no fill.
 * Mono/Caption/M/Medium (Fira Code Medium 11/17.6), trimmed to cap height,
 * text/Secondary.
 */
const NOTIFICATION_PLAIN = {
  style: 'Mono/Caption/M/Medium',
  size: 11,
  weight: 500,
  colour: 'text-secondary',
} as const

/** Figma's defaults: Grey, Small, Padded, no text. The code defaults to a red, medium, unpadded dot. */
const NOTIFICATION_FIGMA_DEFAULTS = { color: 'grey', size: 'small', padded: true } as const

type DividerFigmaWidth = 1.5 | 1 | 0.5

/**
 * Divider. Each line is a stroke centred on a 0-height line, so a 1.5px line
 * reaches 0.75px either side of it. Dashed is 2px on, 2px off.
 * - Not padded: the box is as tall as the line (1.5 or 1px), except .5px,
 *   whose box is 0 tall. Double: two lines 2px apart (centre to centre) in a
 *   2px box, so each line overhangs it by 0.75px.
 * - Padded: 2px above and below the line, so 4px (6px double) tall.
 * - Double only exists at 1.5px.
 */
const DIVIDER = {
  colour: {
    1.5: 'border-notification',
    1: 'border-notification',
    /** Figma oddity, kept: .5px uses a darker token. */
    0.5: 'border-transparent-medium',
  } satisfies Record<DividerFigmaWidth, string>,
  dash: [2, 2],
  doubleGap: 2,
  padding: 2,
} as const

/** Figma's defaults: 1.5px, double, dashed. The code defaults to 1px solid. */
const DIVIDER_FIGMA_DEFAULTS = { width: 1.5, double: true, dashed: true, padded: false } as const

/**
 * Contact Us: a 48px circle, 12px round a 24px chat-bubble icon (the solid
 * glyph is 21.6 × 19.2), shadow "general shadow/small".
 * Fill bg/light (white, #222 in dark); Figma bound it 28 Nov 2026, before
 * which it was plain #ffffff.
 * Prototype: hover in 100ms ease in, out 50ms ease out (icon colour only).
 */
const CONTACT_US = {
  size: 48,
  padding: 12,
  fill: 'bg-light',
  shadow: 'shadow-slots-small',
  icon: { box: 24, glyph: [21.6, 19.2], rest: 'text-tertiary', hover: 'text-secondary' },
  motion: { in: { ms: 100, easing: 'ease-figma-in' }, out: { ms: 50, easing: 'ease-figma-out' } },
} as const

export {
  CONTACT_US,
  DIVIDER,
  DIVIDER_FIGMA_DEFAULTS,
  NOTIFICATION_DOT,
  NOTIFICATION_FIGMA_DEFAULTS,
  NOTIFICATION_FILL,
  NOTIFICATION_PADDING,
  NOTIFICATION_PILL,
  NOTIFICATION_PLAIN,
  NOTIFICATION_STROKE,
}
export type { DividerFigmaWidth, NotificationFigmaColour, NotificationFigmaSize }
