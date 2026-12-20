// Rich text input, copied from Figma (Open HR):
// - the field: .Subcomponents/Input/Rich-text, node 1023:43159, 7 variants
//   (State = Place holder, Hover, Focus, Selected, Filled, Error, Disabled;
//   Show tool bar, show-sec_actions, Swap-buttons, Input Text, Place holder,
//   Text box slot)
// - the labelled field: Inputs/RichText ⌨️, node 1053:47768, 7 variants
// The field is the text area's (.Subcomponents/Input/Text-area, 946:25327):
// same frame, toolbar, states, motion and action button, so it's built on
// TextareaField and those values live in textarea.figma.ts. This file holds
// what's different. Tests check rich-text-field.tsx and rich-text-input.tsx.

import type { TextareaState } from '../textarea/textarea.figma'

type RichTextState = TextareaState

/**
 * Differences from the text area's frame: no 500px cap (Figma sets only the
 * 80px minimum), and its own placeholder. Rest height with the toolbar:
 * 12 + 20 + 12 + 25 + 12 = 81px.
 */
const RICH_TEXT_LAYOUT = {
  minHeight: 80,
  maxHeight: null,
  restHeight: 81,
  placeholder: 'Paste in some rich text',
  /** The Text box slot: 4px above the first block, 12px below the last. */
  textBox: { paddingTop: 4, paddingBottom: 12 },
} as const

/**
 * The text is laid out in blocks ("New line" frames), 8px in on every side,
 * in text/input/focus in every state but Disabled.
 */
const RICH_TEXT_BLOCKS = {
  colour: 'text-input-focus',
  /**
   * A heading: Inter/Body/xL/Medium (15.9/24) in a 20px box with its cap
   * height centred. 8px above when it's first, 16px when it follows another
   * block; 8px below. 36px tall when first, 44px after.
   */
  heading: {
    style: 'Inter/Body/xL/Medium',
    fontSize: 15.9,
    lineHeight: 24,
    box: 20,
    padding: { top: 8, topAfterBlock: 16, bottom: 8, x: 8 },
    height: { first: 36, after: 44 },
  },
  /**
   * A paragraph: Inter/Body/M/Regular (13.8/21) trimmed to cap height. 8px
   * above, 16px below. Three lines: 8 + 52 + 16 = 76px.
   */
  paragraph: {
    style: 'Inter/Body/M/Regular',
    fontSize: 13.8,
    lineHeight: 21,
    padding: { top: 8, bottom: 16, x: 8 },
    threeLines: 76,
  },
  /** A list: a paragraph block with numbers or bullets, 20px in. */
  list: { indent: 20 },
} as const

/**
 * The block under the pointer shows a drag grip: Button/⦿ IconButton, 24px
 * small, 💡 light, with grip-vertical, 11px left of the block and level with
 * its top.
 */
const RICH_TEXT_GRIP = {
  button: { variant: 'light', size: 'sm' },
  icon: 'grip-vertical',
  offset: { x: -11, y: 0 },
} as const

/**
 * The labelled field: label-wrapper, the field (toolbar on), and Helper-Text
 * with no inset, 6px apart. The helper stays Neutral (text/light) in every
 * state, Error included.
 */
const RICH_TEXT_INPUT_FIGMA = {
  gap: 6,
  label: 'label-wrapper',
  helper: { inset: false, colour: 'text-light' },
  toolbar: true,
} as const

/*
 * Figma oddities, kept:
 * - The helper stays grey on Error; only the field turns pink. The message is
 *   still announced.
 * - The text is text/input/focus in every filled state, Error too (the same
 *   colour as the text area's filled and error text).
 * - The toolbar shows Underline and Numbered list in their Hover/Selected
 *   look in every state (as on the text area); the code shows the real state.
 *
 * Figma slips, not copied:
 * - Error has a second drag grip on the right of the paragraph.
 * - The Disabled placeholder has no text style (Inter 13/19.5, the same as
 *   Body/S, so nothing changes).
 *
 * Left out:
 * - A 20px square button beside each heading, at 0% opacity (never seen).
 *
 * Not in Figma, kept in code:
 * - Pasted formatting is kept, cleaned to headings, paragraphs, lines, lists,
 *   bold, italic, underline, strikethrough and http/mailto/tel links;
 *   everything else (colours, fonts, sizes, images) is dropped
 *   (textarea/paste-html.ts).
 * - Links show in text/blue-accent, underlined.
 * - Dragging the grip moves the block; Alt+Shift+↑/↓ moves the block at the
 *   cursor, so it works from the keyboard too.
 * - The corner resize handle and scrollbar, from the text area.
 * - 16px text below the md breakpoint, so iOS Safari doesn't zoom on focus.
 * - The placeholder sits where typing starts: 8px in, on the first
 *   paragraph's baseline, still Body/S. Figma draws it flush in the text box,
 *   8px left of and about 8.5px above where the text goes, so the cursor
 *   showed away from it.
 */

export { RICH_TEXT_BLOCKS, RICH_TEXT_GRIP, RICH_TEXT_INPUT_FIGMA, RICH_TEXT_LAYOUT }
export type { RichTextState }
