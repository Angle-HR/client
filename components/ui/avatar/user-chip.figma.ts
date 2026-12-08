// UserChip, copied from Figma (Open HR): node 9099:471819, 4 variants
// (State Rest / Hover × Order ⬇️ Vertical / ➡️ Horizontal).
// Tests check user-chip.tsx against this.

/** A 24px circular image avatar with its 0.5px border, 8px from the text. No padding, no fill. */
const USER_CHIP_LAYOUT = {
  avatarSize: 24,
  gap: 8,
  /** Vertical: title over sub-text, 6px apart (cap height to cap height). */
  vertical: { gap: 6 },
  /** Horizontal: title then sub-text on one baseline, 3px apart. */
  horizontal: { gap: 3 },
} as const

/** Title: Inter/Body/S/Medium (13px). Sub-text: Inter/Caption/S/Regular (10px). */
const USER_CHIP_TEXT = {
  title: { utility: 'text-body-s', weight: 'font-medium' },
  sub: { utility: 'text-caption-s', weight: 'font-normal' },
} as const

/** Hover darkens both lines one step. */
const USER_CHIP_STATES = {
  rest: { title: 'text-secondary', sub: 'text-tertiary' },
  hover: { title: 'text-primary', sub: 'text-secondary' },
} as const

/*
 * Figma oddities, kept:
 * - The prototype goes Rest → Hover on "mouse up" (a click), and back on
 *   mouse leave, with no transition. The code treats it as hover, instant.
 * - Each variant has a hidden bg/Transparent/light fill; it stays hidden.
 *
 * Not in Figma, kept in code:
 * - Hover only applies when the chip does something (`onClick`); a chip that
 *   only shows a person doesn't react to the pointer.
 * - Long names and sub-text truncate with an ellipsis.
 */

export { USER_CHIP_LAYOUT, USER_CHIP_STATES, USER_CHIP_TEXT }
