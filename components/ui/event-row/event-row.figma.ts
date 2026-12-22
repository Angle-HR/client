// Event row, copied from Figma (Open HR): frame "Event states" 12347:101925,
// read 13 Dec 2026. It's drawn as plain frames, not a component set: Rest
// 12347:101927, Hover 12347:101947, Clicked 12347:101967, and the open menu
// 12347:102302. Tests check event-row.tsx against this.

/** The row: 60px tall closed (8 + 44 + 8), 258 open with the sample details. */
const EVENT_ROW = {
  padding: 8,
  radius: 12,
  /** Rest has no fill. Hover, Clicked and the open menu share one. */
  fill: { rest: null, active: 'bg-transparent-lighter' },
} as const

/**
 * The 44px date tile: the month over the day, 7px apart. Inter's normal digits,
 * not tabular ones: those give the 1 a foot and space "11" 5px wider than Figma.
 */
const EVENT_DATE = {
  size: 44,
  radius: 7,
  gap: 7,
  fill: 'bg-secondary',
  stroke: { width: 0.5, token: 'border-transparent-medium' },
  month: { utility: 'text-caption-s', weight: 'font-semibold', colour: 'text-tertiary' },
  day: { utility: 'text-body-xl', weight: 'font-semibold', colour: 'text-primary' },
} as const

/** 7px from the tile; the title 10px over the line with the time and status. */
const EVENT_TEXT = {
  gapFromDate: 7,
  gap: 10,
  title: { utility: 'text-body-l', weight: 'font-semibold', colour: 'text-primary' },
  line: { utility: 'text-body-xs', colour: 'text-secondary', gap: 4 },
  dot: { utility: 'text-caption-m', colour: 'text-tertiary' },
} as const

/** Wrapped 12px Text Buttons: Join, 6px, then Edit and ⋮ 2px apart. */
const EVENT_ACTIONS = { gap: 6, innerGap: 2 } as const

/**
 * Clicked: a padded 1px Divider 6px in from each side, then label and value
 * rows. 8px between the header, the divider and the rows.
 */
const EVENT_DETAILS = {
  gap: 8,
  divider: { paddingX: 6, paddingY: 2 },
  padding: { top: 4, bottom: 12, left: 52 },
  rowGap: 4,
  labelWidth: 120,
  labelGap: 7,
  paddingY: { location: 6, attendees: 10, description: 5 },
  attendeeGap: 8,
  /** The 12px reply badge sits 2px outside the avatar's bottom-right corner. */
  badge: { size: 12, offset: -2 },
} as const

/** The ⋮ menu: 190 wide, 5px under its button and 10px past its right edge. */
const EVENT_MENU = { width: 190, top: 27, right: -10 } as const

const EVENT_STATUS = {
  accepted: { label: 'Accepted', status: 'success', icon: 'check-badge-solid' },
  awaiting: { label: 'Awaiting reply', status: 'warning', icon: 'question-mark-circle-solid' },
  cancelled: { label: 'Cancelled', status: 'neutral', icon: 'exclamation-triangle-solid' },
} as const

/**
 * From the Events board (12289:338106), read 22 Dec 2026. A phone call shows
 * its number with a copy icon where Join meeting is, and a blue "Copy number"
 * in the details. A cancelled event has "Schedule again" in place of the other
 * buttons, and its title in text/secondary. A past one has no buttons.
 */
const EVENT_KINDS = {
  phone: { icon: 'document-duplicate-solid', inDetails: 'Copy number' },
  cancelled: { title: 'text-secondary', button: 'Schedule again', icon: 'calendar-solid' },
} as const

const EVENT_REPLY = {
  accepted: { label: 'Accepted', colour: 'teal', icon: 'check-badge-solid' },
  awaiting: { label: 'Awaiting reply', colour: 'yellow', icon: 'question-mark-circle-solid' },
} as const

/**
 * Not in Figma: the frames have no transitions (only the Text Buttons do), so
 * this motion is ours. Closing is quicker than opening, since you're done with
 * it. The fades use ease-out-strong. The height uses Figma's gentler ease-out:
 * the strong one covers half the distance in two frames, which looks like a jump.
 */
const EVENT_MOTION = {
  hover: 100,
  height: { open: 150, close: 120 },
  details: { open: 120, close: 80, stagger: 15, rise: 4 },
  join: { hide: 80, show: 120 },
  menu: { open: 150, close: 100, scale: 0.97 },
} as const

/*
 * Figma oddities, kept:
 * - The details start 52px in, 1px right of the title above them.
 * - The blue Join meeting is 13px beside 12px text.
 * - The Events board writes the open location as a blue link with a calendar
 *   icon; this frame has the address and Join meeting, which the code follows.
 *
 * Figma slips, not copied:
 * - The sample says 11:45am - 1:00pm is "1hr 30 min"; the code works it out (1hr 15 min).
 * - "Copy meeting Link" has a stray capital.
 * - Cancel event's icon is 14px and its row 8px-round, where the rows above
 *   are 13px and 7px. The code uses the 24px list item for all three.
 * - The menu's first section has no padding above its line (see FloatingInputSection).
 *
 * Not in Figma, kept in code:
 * - All motion except the Text Buttons' hover.
 * - Keyboard focus: the hover fill and a 1px blue ring, as on other rows.
 * - Under 560px the buttons go below the text, on the right. Under 480px they
 *   line up with the title instead, and ⋮ sits top right, level with it.
 *   (Widths inside the row's padding; the user's call, 2026-12-13.)
 */

export {
  EVENT_ACTIONS,
  EVENT_DATE,
  EVENT_DETAILS,
  EVENT_KINDS,
  EVENT_MENU,
  EVENT_MOTION,
  EVENT_REPLY,
  EVENT_ROW,
  EVENT_STATUS,
  EVENT_TEXT,
}
