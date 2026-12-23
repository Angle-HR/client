// Filter and sort chips, copied from Figma (Open HR, Components page, section
// "Input/Filter" 10664:719094), read 29 Nov 2026:
// - .Subcomponents/Filter-selection, 8290:527645: 16 variants. Hoverable
//   Yes | No × State Rest | Hover | ▼ Open × "❓With?" 🖼️ Avatar | ▬ Icon |
//   Multiple Avatar | Loading | ❌ Close, plus "Show-Icon/Avatar" and the
//   label text ("Alice").
// - .Subcomponents/Filter-logic, 8297:528784: 3 variants, State Rest |
//   Hover | ▼ Open, label "by".
// - .Subcomponents/Sort-selection, 8440:558957: 10 variants. "↕️ Order"
//   ⬆️ Ascending | ⬇️ Descending × State × With ▬ Icon | Loading | ❌ Close.
// - Input/Filtering-item 🧲, 8313:531908: Removable Yes | No.
// - Input/Sort-item ✂️, 8440:559552: one component.
// In use on the Job creation pages ("Search And Table Filtering" 8440:567155):
// "Created by Alice and 99 others ×".
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/filter-figma.test.tsx check the code against this.

/**
 * Every segment (Filter-selection, Filter-logic, Sort-selection): 22px tall
 * (fixed), padding 4 top and bottom, 6 each side, hugs its content, centred.
 * No stroke. Rest has no fill.
 */
const FILTER_SEGMENT = {
  height: 22,
  padding: { y: 4, x: 6 },
  hoverBg: 'bg-transparent-light',
} as const

/** The label: Inter/Body/S/Regular 13/19.5, trimmed to cap height (9px), hugs. */
const FILTER_LABEL = {
  style: 'Inter/Body/S/Regular',
  size: 13,
  lineHeight: 19.5,
  weight: 400,
  trim: 'cap',
} as const

type FilterSelectionKind = 'avatar' | 'icon' | 'loading' | 'close'
type FilterSelectionFigmaWith = '🖼️ Avatar' | 'Multiple Avatar' | '▬ Icon' | 'Loading' | '❌ Close'

/** Figma's "❓With?" values for each kind. Avatar and Multiple Avatar only differ in what sits in the slot. */
const FILTER_SELECTION_FIGMA_WITH: Record<FilterSelectionKind, FilterSelectionFigmaWith[]> = {
  avatar: ['🖼️ Avatar', 'Multiple Avatar'],
  icon: ['▬ Icon'],
  loading: ['Loading'],
  close: ['❌ Close'],
}

interface FilterSelectionKindSpec {
  /** Gap between the visual and the label. */
  gap: number
  /** Corners [top-left, top-right, bottom-right, bottom-left] when hoverable. */
  radius: readonly [number, number, number, number]
  /** Corners when Hoverable = No (only Icon and Loading have that variant). */
  radiusNotHoverable?: readonly [number, number, number, number]
  /** Rest width with the label "Alice" (30px), from Figma. */
  width: number
}

/**
 * Per "❓With?":
 * - Avatar: an avatar/avatar, 14px circular image with border, gap 3. Multiple
 *   Avatar: avatar/avatar-stack at 14px, two faces and the blue "more" tile
 *   (Tight = no, 4px overlap), gap 3. No corners.
 * - Icon: a 14px Solid icon (play-circle), text/Tetiary, gap 2, rounded 6 on
 *   the left (it starts a chip). Hoverable = No has square corners.
 * - Loading: a 40×14 bar, 4px corners, bg/gradient/transparent-light →
 *   -lighter left to right (the Skeleton), no label. No corners.
 * - Close: icon/x-mark Outline 12px, text/Secondary, rounded 6 on the right
 *   (it ends a chip). 24px wide.
 */
const FILTER_SELECTION_KINDS: Record<FilterSelectionKind, FilterSelectionKindSpec> = {
  avatar: { gap: 3, radius: [0, 0, 0, 0], width: 59 },
  icon: { gap: 2, radius: [6, 0, 0, 6], radiusNotHoverable: [0, 0, 0, 0], width: 58 },
  loading: { gap: 2, radius: [0, 0, 0, 0], radiusNotHoverable: [0, 0, 0, 0], width: 52 },
  close: { gap: 2, radius: [0, 6, 6, 0], width: 24 },
}

/** Figma's visuals inside a segment. */
const FILTER_VISUALS = {
  icon: { size: 14, token: 'text-tertiary', example: 'play-circle-solid' },
  avatar: { size: 14, circular: true },
  stack: { size: 14, faces: 2, more: true },
  loading: { width: 40, height: 14, radius: 4 },
  close: { size: 12, token: 'text-secondary', icon: 'x-mark-outline' },
} as const

/** Filter-logic: the label "by" in text/Tetiary, gap 2, no corners. 28px wide. */
const FILTER_LOGIC = {
  label: 'text-tertiary',
  gap: 2,
  radius: [0, 0, 0, 0],
  width: 28,
} as const

type SortOrder = 'ascending' | 'descending'

/**
 * Sort-selection: like Filter-selection's Icon, but a 4px gap. The icon
 * follows "↕️ Order": icon/bars-arrow-up (ascending) or -down (descending),
 * Solid, 14px, text/Tetiary. Rounded 6 on the left. Loading and Close are
 * Filter-selection's (only drawn for Ascending; the order doesn't change them).
 * 122px wide with "Total Applicant".
 */
const SORT_SELECTION = {
  gap: 4,
  radius: [6, 0, 0, 6],
  icon: {
    ascending: 'bars-arrow-up-solid',
    descending: 'bars-arrow-down-solid',
    size: 14,
    token: 'text-tertiary',
  },
  /** Figma's default order. */
  defaultOrder: 'descending' as SortOrder,
} as const

type FilterSegmentState = 'rest' | 'hover' | 'open'

/** Fill per state, the same for every segment: Hover and Open are bg/Transparent/light. */
const FILTER_SEGMENT_STATES: Record<FilterSegmentState, string | null> = {
  rest: null,
  hover: 'bg-transparent-light',
  open: 'bg-transparent-light',
}

/**
 * Filtering-item and Sort-item: the chip round the segments. 24px tall,
 * padding 1, 7px corners, bg/secondary, a 1px inside stroke in border/light
 * (the stroke sits in the padding, so CSS has the border and no padding). No
 * gap and no clip. Between segments, a Divider (Width 1px, not padded, not
 * dashed) turned 90°: 1px wide, 22px tall, border/notification.
 *
 * Filtering-item, Removable = Yes: Filter-selection Icon (Hoverable = No) |
 * Filter-logic | Filter-selection Avatar | Filter-selection Close, 174px.
 * Removable = No drops the Close segment (149px), which leaves the Avatar
 * segment's square corners at the chip's rounded end (Figma oddity, kept).
 * Sort-item: Sort-selection Icon | Close, 149px.
 */
const FILTER_ITEM = {
  height: 24,
  padding: 1,
  radius: 7,
  bg: 'bg-secondary',
  border: 'border-light',
  borderWidth: 1,
  clip: false,
  divider: { width: 1, height: 22, token: 'border-notification', padded: false },
} as const

/**
 * The menu under a segment: Inputs/Floating Input ↕️ at 220px wide (FIXED),
 * placed 25px below the segment's top (3px under it) and level with its left
 * edge, over everything (absolute).
 * - Avatar and Multiple Avatar: search (Medium, Clicked, "Search…") over
 *   List Item/Multi-Select rows, 32px, checkbox + 16px square avatar
 *   ("Select all" first, no avatar). Multiple Avatar's panel is fixed at
 *   261px tall and clips, with the scrollbar on: under the 36px search and
 *   the 1/5px padding, 219px of the list shows and it scrolls.
 * - Icon: no search, List Item/Default rows with 14px Solid icons in
 *   text/Tetiary (the job statuses: Open jobs, Paused jobs, Draft, Closed,
 *   Archived, Expired).
 * - Filter-logic: no search, List Item/Default rows with text only: Is,
 *   Is not, And, By, To, On.
 * - Sort-selection: no search, List Item/Selected rows: Ascending Order and
 *   Descending Order with their bars-arrow icons, the current one checked.
 */
const FILTER_MENU = {
  width: 220,
  top: 25,
  left: 0,
  /** The list's height when it scrolls: the 261px panel less search and padding. */
  scrollHeight: 219,
  scrollPanelHeight: 261,
  logicOptions: ['Is', 'Is not', 'And', 'By', 'To', 'On'],
  sortOptions: { ascending: 'Ascending Order', descending: 'Descending Order' },
} as const

/**
 * Prototype, on every segment that has the states:
 * - Hover in and out: instant.
 * - Click on Hover → Open: Smart animate 150ms on the strong ease out (30ms
 *   Ease in until 23 Dec 2026). The fill is the same, so only the menu changes:
 *   it fades in. The code also grows it from the segment, as every other menu
 *   does; Figma has no closed menu layer to grow from.
 * - Open → Rest on mouse leave: instant (a prototype shortcut; see below).
 *
 * Not in Figma: the menu closes with Escape, a click outside, a pick, or focus
 * leaving; Escape puts focus back on the segment. Keyboard focus shows the
 * hover fill and a 1px blue inside outline, as tabs do.
 */
const FILTER_MOTION = {
  hover: { ms: 0 },
  open: { ms: 150, easing: 'ease-out-strong' },
  close: { ms: 0 },
} as const

/** Light and dark values Figma resolves to (the code tokens match, checked 29 Nov 2026). */
const FILTER_COLOURS = {
  'bg-transparent-light': ['#000000 4%', '#ffffff 6%'],
  'bg-secondary': ['#ffffff', '#171717'],
  'border-light': ['#f1f1f1', '#222222'],
  'border-notification': ['#000000 6%', '#ffffff 6%'],
  'text-secondary': ['#666666', '#b3b3b3'],
  'text-tertiary': ['#999999', '#818181'],
  'bg-gradient-transparent-light': ['#000000 6%', '#ffffff 8%'],
  'bg-gradient-transparent-lighter': ['#000000 2%', '#ffffff 3%'],
} as const

export {
  FILTER_COLOURS,
  FILTER_ITEM,
  FILTER_LABEL,
  FILTER_LOGIC,
  FILTER_MENU,
  FILTER_MOTION,
  FILTER_SEGMENT,
  FILTER_SEGMENT_STATES,
  FILTER_SELECTION_FIGMA_WITH,
  FILTER_SELECTION_KINDS,
  FILTER_VISUALS,
  SORT_SELECTION,
}
export type {
  FilterSegmentState,
  FilterSelectionFigmaWith,
  FilterSelectionKind,
  FilterSelectionKindSpec,
  SortOrder,
}
