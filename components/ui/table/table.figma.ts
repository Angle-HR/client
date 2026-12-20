// Table, copied from Figma (Open HR, "✅ 1---Job creation Flow Ready for Dev"
// page, not the Components page), read 11 Dec 2026:
// - Table/Job-Title ⚜️ (6970:149719): the group header, 48 variants.
//   🗺️ Layout List | Grid × "Closed ?" No | Yes × Type (8) × State Rest | Hover,
//   plus "Show-title-items 🧩" (the column labels, off by default),
//   "Show number #️⃣" (on) and "#️⃣ Total number" (text, "32").
// - Table/Jobs-Item 🍽️ (6970:150550): the row, 21 variants.
//   "Template Jobs ?" No | Yes × 🗺️ Layout List | short | Grid × Selected no |
//   yes × State Rest | Hover | empty.
// - Table/.Subcomponents/empty (7286:190659): a 56px blank row, the last child
//   of the table in every jobs screen that has it.
// The reference screen is "Table View" (7964:468485).
//
// This file covers the List and short layouts. Grid (the board: Table/Job-Title
// Grid, Table/Grid-coloums, Jobs-Item Grid) is still the hand-built
// components/jobs/jobs-board.tsx.
//
// Values are the token names Figma binds, as CSS variable suffixes. Tests in
// components/ui/__tests__/table-figma.test.tsx check the code against this.

type TableGroupType =
  | 'open'
  | 'paused'
  | 'closed'
  | 'draft'
  | 'archived'
  | 'expired'
  | 'template-pinned'
  | 'template-others'

interface TableGroupTypeSpec {
  figma: string
  /** The label Figma shows. */
  label: string
  /** Solid icon file in /public/dashboard/icons (14px). */
  icon: string
  /** The icon's fill. */
  iconToken: string
  /**
   * The wash over bg/secondary, per state. `rest` and `hover` are an open
   * group ("Closed ?" = No); `collapsedRest` and `collapsedHover` a collapsed
   * one ("Closed ?" = Yes).
   */
  fill: { rest: string; hover: string; collapsedRest: string; collapsedHover: string }
}

/**
 * Per Type. An open group rests on bg/Transparent/lighter and takes its own
 * wash on hover; a collapsed group wears its wash all the time. Archived and
 * Expired wear theirs at rest too (the same value as bg/Transparent/lighter).
 *
 * Figma oddities, kept:
 * - Template-Others binds bg/table/expired and bg/table/icon-expired, not its
 *   own bg/table/template-others tokens (same values).
 * - Template-Others collapsed at rest stays on bg/Transparent/lighter.
 * - Expired's icon is the Outline "stop, end, expired"; every other type uses
 *   a Solid icon. The code only has the solid file (stop-end-solid), which
 *   is what's used.
 * - bg/table/template-pin has no usable dark value: Figma stores an alias
 *   with an opacity field (fuchsia at 10), which doesn't resolve. The code
 *   uses the light value, fuchsia/alpha_2 (#d6409f at 10%), in both themes.
 */
const TABLE_GROUP_TYPES: Record<TableGroupType, TableGroupTypeSpec> = {
  open: {
    figma: 'Open',
    label: 'Open jobs',
    icon: 'play-circle-solid',
    iconToken: 'bg-table-icon-open',
    fill: {
      rest: 'bg-transparent-lighter',
      hover: 'bg-table-open',
      collapsedRest: 'bg-table-open',
      collapsedHover: 'bg-table-open',
    },
  },
  paused: {
    figma: 'Paused',
    label: 'Paused jobs',
    icon: 'pause-circle-solid',
    iconToken: 'bg-table-icon-paused',
    fill: {
      rest: 'bg-transparent-lighter',
      hover: 'bg-table-paused',
      collapsedRest: 'bg-table-paused',
      collapsedHover: 'bg-table-paused',
    },
  },
  closed: {
    figma: 'Closed',
    label: 'Closed',
    icon: 'check-circle-solid',
    iconToken: 'bg-table-icon-closed',
    fill: {
      rest: 'bg-transparent-lighter',
      hover: 'bg-table-closed',
      collapsedRest: 'bg-table-closed',
      collapsedHover: 'bg-table-closed',
    },
  },
  draft: {
    figma: 'Draft',
    label: 'Draft',
    icon: 'minus-circle-solid',
    iconToken: 'bg-table-icon-draft',
    fill: {
      rest: 'bg-transparent-lighter',
      hover: 'bg-table-draft',
      collapsedRest: 'bg-table-draft',
      collapsedHover: 'bg-table-draft',
    },
  },
  archived: {
    figma: 'Archived',
    label: 'Archived',
    icon: 'stop-solid',
    iconToken: 'bg-table-icon-archived',
    fill: {
      rest: 'bg-table-archived',
      hover: 'bg-table-archived',
      collapsedRest: 'bg-table-archived',
      collapsedHover: 'bg-table-archived',
    },
  },
  expired: {
    figma: 'Expired',
    label: 'Expired',
    icon: 'stop-end-solid',
    iconToken: 'bg-table-icon-expired',
    fill: {
      rest: 'bg-table-expired',
      hover: 'bg-table-expired',
      collapsedRest: 'bg-table-expired',
      collapsedHover: 'bg-table-expired',
    },
  },
  'template-pinned': {
    figma: 'Template-Pinned',
    label: 'Pinned',
    icon: 'pin-solid',
    iconToken: 'bg-table-icon-template-pin',
    fill: {
      rest: 'bg-transparent-lighter',
      hover: 'bg-table-template-pin',
      collapsedRest: 'bg-table-template-pin',
      collapsedHover: 'bg-table-template-pin',
    },
  },
  'template-others': {
    figma: 'Template-Others',
    label: 'Others',
    icon: 'ellipsis-horizontal-solid',
    iconToken: 'bg-table-icon-expired',
    fill: {
      rest: 'bg-transparent-lighter',
      hover: 'bg-table-expired',
      collapsedRest: 'bg-transparent-lighter',
      collapsedHover: 'bg-table-expired',
    },
  },
}

/**
 * Table/Job-Title, List layout. 32px tall, 16px each side, 2px between the
 * toggle area and the column labels. The wash sits over bg/secondary (so rows
 * don't show through when it sticks). Hover adds a 1px bottom stroke, inside:
 * border/Transparent/lighter on an open group, border/Transparent/light on a
 * collapsed one; at rest the stroke is `non` (transparent).
 *
 * The toggle area ("wrapper") fills, with 2px each side and 8px between the
 * 10px chevron (text/Secondary; chev down when open, chev right when
 * collapsed) and the label. The label is the 14px status icon, 2px, then the
 * text: Inter/Body/xS/Medium 12/19.2 in text/Secondary, trimmed to cap height.
 * A collapsed group follows it, 3px away and on the baseline, with the count:
 * "⋅", 3px, the number, both Inter/Caption/S/Regular 10/16 in text/Tetiary.
 * An open group hides the count.
 *
 * Motion (prototype): hover in and out Smart animate 50ms Ease in; the click
 * that collapses or opens the group, 20ms Ease out.
 */
const TABLE_GROUP_HEADER = {
  height: 32,
  paddingX: 16,
  gap: 2,
  background: 'bg-secondary',
  hairline: {
    width: 1,
    rest: 'non',
    hover: 'border-transparent-lighter',
    collapsedHover: 'border-transparent-light',
  },
  toggle: {
    gap: 8,
    paddingX: 2,
    chevron: {
      size: 10,
      token: 'text-secondary',
      open: 'chev-down-solid',
      collapsed: 'chev-right-solid',
    },
  },
  label: {
    gap: 2,
    icon: 14,
    style: 'Inter/Body/xS/Medium',
    size: 12,
    lineHeight: 19.2,
    weight: 500,
    token: 'text-secondary',
  },
  count: {
    gap: 3,
    separator: '⋅',
    style: 'Inter/Caption/S/Regular',
    size: 10,
    lineHeight: 16,
    weight: 400,
    token: 'text-tertiary',
  },
  motion: {
    hover: { duration: 50, easing: 'ease-in' },
    unhover: { duration: 50, easing: 'ease-in' },
    toggle: { duration: 20, easing: 'ease-out' },
  },
} as const

/**
 * "Show-title-items 🧩": the column labels, shown on the first group's header
 * only. Each label sits in a fixed-width, full-height box with 12px each side:
 * Inter/Body/xS/Medium 12/19.2 in text/Secondary, trimmed to cap height. The
 * last box is 32px and holds an 11px ellipsis-horizontal (text/Secondary), a
 * Text button with no padding. Figma gives it no menu.
 */
const TABLE_COLUMN_LABEL = {
  paddingX: 12,
  style: 'Inter/Body/xS/Medium',
  size: 12,
  lineHeight: 19.2,
  weight: 500,
  token: 'text-secondary',
  action: { width: 32, icon: 'ellipsis-horizontal-solid', iconSize: 11, token: 'text-secondary' },
} as const

/**
 * Column widths, the same in the header and the rows. Everything to the right
 * of the title is fixed except the department chip, which hugs (12px each
 * side) and so sits right against the next column.
 */
const TABLE_COLUMNS = {
  jobs: [
    { key: 'managedBy', label: 'Managed by', width: 100 },
    { key: 'location', label: 'Location', width: 130 },
    { key: 'totalApplicants', label: 'Total Applicant', width: 111 },
    { key: 'newApplicants', label: 'New', width: 60 },
    { key: 'datePosted', label: 'Date posted', width: 100 },
  ],
  templates: [
    { key: 'createdBy', label: 'Created by', width: 130 },
    { key: 'visibility', label: 'Visibility', width: 130 },
    { key: 'timesUsed', label: 'Times used', width: 91 },
    { key: 'lastUsed', label: 'Last used', width: 100 },
  ],
  /** The more button's column, at the end of every row and the label row. */
  action: 32,
} as const

/**
 * Table/Jobs-Item, List layout ("Template Jobs ?" No and Yes share it).
 * 40px tall, 16px each side, 2px between cells, no fill at rest, no stroke.
 *
 * - Hover: bg/Transparent/light.
 * - Selected: bg/Transparent/blue-accent lighter; selected and hovered stacks
 *   both fills.
 * - The first cell fills: the checkbox (Box Size 11px, Hoverable, so a 17px
 *   box) at 0% opacity until the row is hovered or selected, 4px, then the
 *   title: Inter/Body/S/Medium 13/19.5 in text/primary, trimmed to cap height,
 *   4px above and below, cut off with an ellipsis.
 * - Every other cell is full height with 12px each side. Plain text cells are
 *   Inter/Body/xS/Medium 12/19.2 in text/Secondary, cut off with an ellipsis.
 * - The last cell is 32px with the more button centred: a wrapped Text button,
 *   12px size, with an 11px ellipsis-horizontal (so 23px square).
 *
 * Motion (prototype): hover in Smart animate 20ms Ease in, out 50ms Ease out.
 */
const TABLE_ROW = {
  height: 40,
  paddingX: 16,
  gap: 2,
  fill: {
    rest: null,
    hover: 'bg-transparent-light',
    selected: 'bg-transparent-blue-accent-lighter',
    selectedHover: ['bg-transparent-blue-accent-lighter', 'bg-transparent-light'],
  },
  lead: { gap: 4 },
  checkbox: { box: 11, hoverable: true, opacity: { rest: 0, hover: 1, selected: 1 } },
  title: {
    paddingY: 4,
    style: 'Inter/Body/S/Medium',
    size: 13,
    lineHeight: 19.5,
    weight: 500,
    token: 'text-primary',
  },
  cell: {
    paddingX: 12,
    style: 'Inter/Body/xS/Medium',
    size: 12,
    lineHeight: 19.2,
    weight: 500,
    token: 'text-secondary',
  },
  more: {
    width: 32,
    textButtonSize: 'sm',
    wrapped: true,
    icon: 'ellipsis-horizontal-solid',
    iconSize: 11,
  },
  motion: {
    hover: { duration: 20, easing: 'ease-in' },
    unhover: { duration: 50, easing: 'ease-out' },
  },
} as const

/**
 * Table/Jobs-Item, "short" layout ("Template Jobs ?" Yes only): the template
 * picker's row. 40px tall, 6px each side, 10px corners, 2px between cells,
 * the same fills and motion as the List row.
 *
 * The first cell fills: a 22px Radio Button (no text), 4px, the title (hugs,
 * same style as the List row), 4px, then the department chip (transparent).
 * The radio is at 0% opacity at rest and 100% when hovered or selected.
 * The next two cells are 130px, 12px each side.
 *
 * Figma oddity, kept as far as it shows: the radio is set to State=Disabled at
 * rest and when selected and hovered. At rest it's invisible; selected and
 * hovered, the code shows the normal selected radio, since a disabled one
 * would say the row can't be picked.
 */
const TABLE_ROW_SHORT = {
  height: 40,
  paddingX: 6,
  radius: 10,
  gap: 2,
  lead: { gap: 4 },
  radio: { size: 22, opacity: { rest: 0, hover: 1, selected: 1 } },
  columns: [130, 130],
} as const

/** Table/.Subcomponents/empty: a blank 56px row at the end of the table. */
const TABLE_END = { height: 56 } as const

/** Light and dark values Figma resolves to (checked 11 Dec 2026). */
const TABLE_COLOURS = {
  'bg-secondary': ['#ffffff', '#171717'],
  'bg-transparent-lighter': ['#00000005', '#ffffff08'],
  'bg-transparent-light': ['#0000000a', '#ffffff0f'],
  'border-transparent-lighter': ['#00000005', '#ffffff08'],
  'border-transparent-light': ['#0000000a', '#ffffff0f'],
  'bg-transparent-blue-accent-lighter': ['blue/alpha_5', 'blue/alpha_5'],
  'bg-table-open': ['#0ac5b308', '#067a6f08'],
  'bg-table-paused': ['#f0c00008', '#9468000d'],
  'bg-table-closed': ['#4cc38a0f', '#18794e0d'],
  'bg-table-draft': ['#0078a108', '#0078a108'],
  'bg-table-archived': ['#00000005', '#ffffff08'],
  'bg-table-expired': ['#00000005', '#ffffff08'],
  'bg-table-template-pin': ['#d6409f1a', 'unresolved'],
  'bg-table-icon-open': ['#067a6f', '#067a6f'],
  'bg-table-icon-paused': ['#946800', '#946800'],
  'bg-table-icon-closed': ['#18794e', '#18794e'],
  'bg-table-icon-draft': ['#0078a1', '#0078a1'],
  'bg-table-icon-archived': ['#666666', '#666666'],
  'bg-table-icon-expired': ['#666666', '#666666'],
  'bg-table-icon-template-pin': ['#d6409f', '#d6409f'],
  'text-primary': ['#333333', '#ebebeb'],
  'text-secondary': ['#666666', '#b3b3b3'],
  'text-tertiary': ['#999999', '#818181'],
} as const

export {
  TABLE_COLOURS,
  TABLE_COLUMN_LABEL,
  TABLE_COLUMNS,
  TABLE_END,
  TABLE_GROUP_HEADER,
  TABLE_GROUP_TYPES,
  TABLE_ROW,
  TABLE_ROW_SHORT,
}
export type { TableGroupType, TableGroupTypeSpec }
