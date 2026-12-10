// Time input, copied from Figma (Open HR):
// - Inputs/Time Picker ⏰, node 11920:435682, 4 variants (State Rest / Filled /
//   Open × Position Down / Up, Open only for Up).
// - the field: Inputs/Text input ✏️ at 32px (1053:47796), the same field as the
//   Date Picker, with the Calendar suffix swapped to icon/clock (Outline).
// - the list (updated in Figma 10 Dec 2026, was 🦄 Slots): Inputs/Floating
//   Input ↕️ (7499:174620) with ✨ ITEM 0 and scrollbar on, and Show Header,
//   Show Sub-Header, ✨ Input (the search) and More ?? (the bottom fade) off.
//   One Floating Input Section (with border=no, no title) holds 🖱️ List
//   Item/Selected ✅ rows at 24px.
// Tests check time-input.tsx against this.

import { INPUT_LAYOUT, INPUT_STATES } from './input.figma'

/** The 32px field, as the Date Picker's. Figma draws it 128px wide. */
const TIME_LAYOUT = { ...INPUT_LAYOUT.md, width: 128, clockIcon: 'clock-outline' } as const

/**
 * 00 : 00 ⋅ AM. In Figma each part hugs its text, 4px apart, Body M (13.8px);
 * in code each part keeps one width (see below). The ":"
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

/** Open: the field takes the Hover look, as the Date Picker. */
const TIME_OPEN = { fieldState: 'hover' } as const

/**
 * The list: the Floating Input panel (padding 1/1/5/1, corners 10 top and 12
 * bottom, bg/light, 0.5px border/Transparent/medium, general shadow/small;
 * values in floating-input.figma.ts) with its scrollbar and no fade. The
 * section has 4px on top, the rows 4px in from each side and 2px apart.
 * - 127px wide: 1px narrower than the 128px field (left edges lined up).
 * - Down: 140px tall, 2px below the field. Up: 150px tall, 3px above it.
 */
const TIME_LIST = {
  component: 'FloatingInput',
  widthInset: 1,
  height: { down: 140, up: 150 },
  offset: { down: 2, up: 3 },
  scrollbar: true,
  fade: false,
  sectionPaddingTop: 4,
  rowGap: 2,
  row: { component: 'ListItemSelected', size: 24, text: 'text-body-s' },
  /** The chosen time carries icon/check (Outline) in text/Secondary at the right. */
  check: 'check-outline',
} as const

const TIME_STATES = INPUT_STATES

/*
 * Figma oddities, kept:
 * - Open uses the Hover field, not Focus (as the Date Picker).
 * - Up places the list 3px above the field, over the label.
 * - The list is 1px narrower than the field, 2px below it but 3px above it,
 *   and 10px taller above (150) than below (140).
 *
 * Figma's sample list repeats 02:00 PM; the code lists every step in order.
 *
 * Not in Figma, kept in code:
 * - Typing the time straight into the parts: hours 1–12, minutes 0–59, and
 *   A or P (or ↑/↓) for AM/PM. A one-digit part is padded when you leave it.
 * - Each part is as wide as the widest thing it can hold (two digits, or AM),
 *   so the field doesn't change as you type (asked for, 10 Dec 2026). A
 *   filled 11 : 30 is a little more spaced than Figma's, where parts hug.
 * - The list steps every 30 minutes by default (`step`); Figma shows half hours.
 * - With no time set, the list opens scrolled to 09:00 AM.
 * - listPosition "auto", the list pinned to the window, error text and 16px
 *   text on small screens, all as the Date input.
 * - Keyboard: ↑/↓ move through the list, Enter picks, Escape closes.
 */

export { TIME_BUTTON, TIME_LAYOUT, TIME_LIST, TIME_OPEN, TIME_SEGMENTS, TIME_STATES }
