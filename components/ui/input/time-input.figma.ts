// Time input, copied from Figma (Open HR):
// - Inputs/Time Picker ⏰, node 11920:435682, 4 variants (State Rest / Filled /
//   Open × Position Down / Up, Open only for Up).
// - the field: Inputs/Text input ✏️ at 32px (1053:47796), the same field as the
//   Date Picker, with the Calendar suffix swapped to icon/clock (Outline).
// - the list: 🦄 Slots (10584:645445) Padding 8px, Gap 4px, bg Light, shadow
//   Large, holding 🖱️ List Item/Selected ✅ rows at 24px.
// Tests check time-input.tsx against this.

import { INPUT_LAYOUT, INPUT_STATES } from './input.figma'

/** The 32px field, as the Date Picker's. Figma draws it 128px wide. */
const TIME_LAYOUT = { ...INPUT_LAYOUT.md, width: 128, clockIcon: 'clock-outline' } as const

/**
 * 00 : 00 ⋅ AM. Each part hugs its text, 4px apart, Body M (13.8px). The ":"
 * and "⋅" are text/light and 4px wide; the digits and AM use the field's text
 * tokens (text/input/place-holder empty, text/input/filled once set).
 */
const TIME_SEGMENTS = {
  gap: 4,
  colon: ':',
  dot: '⋅',
  separatorColour: 'text-light',
  separatorWidth: 4,
  placeholders: ['00', '00', 'AM'],
} as const

/** The clock button: Tertiary IconButton (32px) at Rest in every state, 14px icon in text/input/icon-suffix. */
const TIME_BUTTON = { variant: 'tertiary', size: 'md', iconSize: 14 } as const

/**
 * Open: the field takes the Hover look (as the Date Picker) and the list
 * hangs 3px from it, the same width as the field.
 */
const TIME_OPEN = { fieldState: 'hover', offset: 3 } as const

/** The list: Slots, Large shadow on bg/light, 14px corners, 8px padding, rows 4px apart, 139px tall. */
const TIME_LIST = {
  slots: { background: 'light', shadow: 'large', gap: 4 },
  height: 139,
  row: { component: 'ListItemSelected', size: 24, text: 'text-body-s' },
  /** The chosen time carries icon/check (Outline) in text/Secondary at the right. */
  check: 'check-outline',
} as const

const TIME_STATES = INPUT_STATES

/*
 * Figma oddities, kept:
 * - Open uses the Hover field, not Focus (as the Date Picker).
 * - Up places the list 3px above the field, over the label.
 *
 * Figma's sample list repeats 02:00 PM; the code lists every step in order.
 *
 * Not in Figma, kept in code:
 * - Typing the time straight into the parts: hours 1–12, minutes 0–59, and
 *   A or P (or ↑/↓) for AM/PM. A one-digit part is padded when you leave it.
 * - The list steps every 30 minutes by default (`step`); Figma shows half hours.
 * - With no time set, the list opens scrolled to 09:00 AM.
 * - listPosition "auto", the list pinned to the window, error text and 16px
 *   text on small screens, all as the Date input.
 * - Keyboard: ↑/↓ move through the list, Enter picks, Escape closes.
 */

export { TIME_BUTTON, TIME_LAYOUT, TIME_LIST, TIME_OPEN, TIME_SEGMENTS, TIME_STATES }
