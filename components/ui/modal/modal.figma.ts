// Modal as Figma draws it. Figma has no Modal component: each modal is a frame
// drawn over the "overlay" component (6059:73322) on its screen. These values
// are what the ~200 modal frames share, read 28 Nov 2026 through the overlay's
// instances. Typical frame: "Move to draft", 7964:213223.

/**
 * The scrim: the overlay component's rectangle, black at 25% (a plain value,
 * so Figma has it the same in dark mode). No blur. Not in Figma: dark mode
 * uses black at 50%, since 25% barely darkens a dark page (the user's call,
 * 20 Dec).
 */
const MODAL_SCRIM = { colour: 'rgba(0,0,0,0.25)', darkColour: 'rgba(0,0,0,0.5)' } as const

/**
 * The shell: bg/primary (#f7f7f7, #1d1d1d dark), 12px corners, no stroke and
 * no shadow. The card sits 3px in from the sides and bottom, under the 42px
 * title bar.
 * Kept out: Figma clips most shells to their corners; code doesn't, so
 * dropdowns inside a modal aren't cut off.
 */
const MODAL_SHELL = {
  bg: 'bg-primary',
  radius: 12,
  inset: 3,
  titleBar: 42,
} as const

/** Widths Figma draws modals at. 400 is by far the most common. */
const MODAL_WIDTHS = [400, 500, 584, 661, 700, 820] as const

/**
 * Title: Inter/Body/S/Medium, trimmed to cap height and centred in the 42px
 * bar, 14px padding top and bottom and 20px each side, an optional 14px icon
 * 2px before it. The icon takes the title's colour.
 * - default: text/primary (#333, #ebebeb dark). Most modals.
 * - red: text/Error (#e5484d in both themes). "Delete selection".
 * - blue: text/btn-blue/tetiary (#3e63dd in both themes). "Add a question".
 * Figma oddities, kept: the blue title has 12px each side instead of 20px.
 * A few modals (e.g. "Invite a new team member") put 4px between icon and
 * title; code uses 2px everywhere.
 */
const MODAL_TITLE = {
  paddingY: 14,
  gap: 2,
  icon: 14,
  text: 'text-body-s font-medium text-trim-cap',
  accents: {
    default: { colour: 'text-primary', paddingX: 20 },
    red: { colour: 'text-error', paddingX: 20 },
    blue: { colour: 'text-btn-blue-tertiary', paddingX: 12 },
  },
} as const

/**
 * Close: a 44 × 42 frame, 10px each side, round the "⬛︎ Tetiary" Icon Button
 * at 24px with the 14px x-mark (solid; a 7px glyph, text/Secondary).
 */
const MODAL_CLOSE = {
  width: 44,
  paddingX: 10,
  variant: 'tertiary',
  size: 24,
  icon: 'x-mark-solid',
} as const

/**
 * Card: bg/secondary (white, #171717 dark), 10px corners, 18px padding and a
 * 28px gap between its rows. Some modals use other values, all from Figma:
 * gap 24 (Disqualify, Save as template, Withdraw contract), 32, 14 (Keyboard
 * shortcuts), 12 (Disqualification email) or 10; padding 20 (Add a question),
 * 10 or 8 (Disqualification email, 11311:250454).
 */
const MODAL_CARD = {
  bg: 'bg-secondary',
  radius: 10,
  padding: 18,
  gap: 28,
  gaps: [10, 12, 14, 24, 28, 32],
  paddings: [8, 10, 18, 20],
} as const

/**
 * Actions: the last row of the card, 6px above it, 10px between two 32px
 * Primary Buttons that share the width: Default (Cancel) then Blue, or Red
 * for a destructive action.
 */
const MODAL_ACTIONS = { paddingTop: 6, gap: 10 } as const

/**
 * No prototype transitions: every modal is drawn open on its screen. The timing
 * is written in the overlay component's description (6059:73322, 23 Dec 2026)
 * and lives in DIALOG_MOTION (use-dialog-motion.ts).
 */
const MODAL_MOTION = null

/** The Figma frame for each modal in the code, where it differs from the defaults. */
const MODAL_FIGMA_EXAMPLES = {
  'Move to draft': { node: '7964:213223', width: 400 },
  'Delete selection': { node: '8928:561264', width: 400, accent: 'red' },
  'Add a question': { node: '9270:378041', width: 584, accent: 'blue', padding: 20, gap: 10 },
  'Disqualify {name}': { node: '11311:250619', width: 500, gap: 24 },
  'Disqualification email': { node: '11311:250454', width: 661, gap: 12, padding: 8 },
  'Keyboard shortcuts': { node: '11311:249740', width: 500, gap: 14 },
} as const

export {
  MODAL_ACTIONS,
  MODAL_CARD,
  MODAL_CLOSE,
  MODAL_FIGMA_EXAMPLES,
  MODAL_MOTION,
  MODAL_SCRIM,
  MODAL_SHELL,
  MODAL_TITLE,
  MODAL_WIDTHS,
}
