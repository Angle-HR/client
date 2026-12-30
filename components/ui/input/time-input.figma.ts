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
// - Without the button (Figma 12174:280559, the availability rows on the Job
//   Screening Flow page): a Time Picker instance, State Filled, with the Text
//   input at 🏗️ Height 25px, Show Label off and no suffix button. 88px wide
//   (fixed), padding 8 left and 1 right, 7px corners, Body S (13px), and ⋅
//   between every part. Two sit in a row 6px apart with an 8px Divider (1px)
//   between them. Its parts hug their text, as in Figma: nothing is typed
//   there, so the fixed part widths aren't needed.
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

/**
 * The clock button: Tertiary IconButton (32px) at Rest in every state, 14px icon
 * in text/input/icon-suffix. In the code it keeps its hover look while open, as
 * every menu button does (the user's call, 22 Dec).
 */
const TIME_BUTTON = { variant: 'tertiary', size: 'md', iconSize: 14 } as const

/** Open: the field takes the Hover look, as the Date Picker. */
const TIME_OPEN = { fieldState: 'hover' } as const

/**
 * The list: the Floating Input panel (padding 1/1/5/1, corners 10 top and 12
 * bottom, bg/light, 0.5px border/Transparent/medium, general shadow/small;
 * values in floating-input.figma.ts) with its scrollbar and no fade. The
 * section has 4px on top, the rows 4px in from each side and 2px apart.
 * - 127px wide: 1px narrower than the 128px field (left edges lined up). In
 *   code it fills the field's width (asked for, 10 Dec 2026).
 * - Down: 140px tall, 2px below the field. Up: 150px tall, 3px above it.
 */
const TIME_LIST = {
  component: 'FloatingInput',
  /** Figma's list is this much narrower than the field; code uses 0, so the list fills it. */
  figmaWidthInset: 1,
  /**
   * Not in Figma: the narrowest list that fits a time and its check. The
   * panel's 1px each side, the section's 4px each side, the row's 6px, the
   * widest time ("04:00 AM", 61.1px at 13px), 8px, the 14px check and 8px.
   * Narrower lists (under the 88px field) leave the check out.
   */
  checkFitsFrom: 2 + 8 + 6 + 62 + 8 + 14 + 8,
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

/**
 * The field at Figma's two Text input heights. 32px is the Time Picker's own;
 * 25px is the buttonless instance's. The 25px instance has ⋅ in place of the
 * colon.
 */
const TIME_SIZES = {
  md: {
    height: 32,
    radius: 8,
    paddingLeft: 8,
    text: 'text-body-m',
    separatorWidth: 4,
    colon: ':',
    button: 'md',
  },
  sm: {
    height: 25,
    radius: 7,
    paddingLeft: 8,
    text: 'text-body-s',
    separatorWidth: 3,
    colon: '⋅',
    button: 'sm',
  },
} as const

/** The buttonless example: two 88px fields, 6px apart, an 8px Divider between. */
const TIME_RANGE_EXAMPLE = {
  width: 88,
  /** Not in Figma: see "Without the button, 8px on the right" below. */
  codeWidth: 92,
  paddingRight: 8,
  gap: 6,
  divider: { width: 8, line: 'thin' },
} as const

const TIME_STATES = INPUT_STATES

/*
 * Figma oddities, kept:
 * - Open uses the Hover field, not Focus (as the Date Picker).
 * - Up places the list 3px above the field, over the label.
 * - The 25px buttonless time uses ⋅ between hour and minute, not a colon.
 * - The list is 2px below the field but 3px above it, and 10px taller above
 *   (150) than below (140).
 *
 * Figma's sample list repeats 02:00 PM; the code lists every step in order.
 *
 * Not in Figma, kept in code:
 * - Typing the time straight into the parts: hours 1–12, minutes 0–59, and
 *   A or P (or ↑/↓) for AM/PM. A one-digit part is padded when you leave it.
 * - Each part is as wide as the widest thing it can hold (two digits, or AM),
 *   so the field doesn't change as you type (asked for, 10 Dec 2026). A
 *   filled 11 : 30 is a little more spaced than Figma's, where parts hug.
 * - The list fills the field's width; Figma's is 1px narrower (asked for,
 *   10 Dec 2026). It's measured on the field, so it still fills it when the
 *   field grows past its container on phones (16px text).
 * - The list steps every 30 minutes by default (`step`); Figma shows half hours.
 * - With no time set, the list opens scrolled to 09:00 AM.
 * - Without the button, the field is one button: click, Enter, Space, ↓ or ↑
 *   opens the list, and the time is picked rather than typed. Its keyboard
 *   focus takes the Text input's Focus look. Figma draws only Filled.
 * - A list narrower than checkFitsFrom (108px; under the 88px field) has no
 *   room for the check, so it's left out (chosen 10 Dec 2026). The chosen
 *   time still opens at the top and stays selected for screen readers.
 * - Without the button, 8px on the right, as on the left, and 92px (5.75rem) wide.
 *   Figma's 88px sample shows 11 ⋅ 30, whose narrow digits leave 7px after AM;
 *   09 ⋅ 00 left 1px (the user's call, 30 Dec 2026). 92px fits every time.
 * - listPosition "auto", the list pinned to the window, error text and 16px
 *   text on small screens, all as the Date input.
 * - Keyboard: ↑/↓ move through the list, Enter picks, Escape closes.
 */

export {
  TIME_BUTTON,
  TIME_LAYOUT,
  TIME_LIST,
  TIME_OPEN,
  TIME_RANGE_EXAMPLE,
  TIME_SEGMENTS,
  TIME_SIZES,
  TIME_STATES,
}
