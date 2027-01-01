'use client'

import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react'

import { TextButton } from '../button/text-button'
import { MaskIcon } from '../icons/mask-icon'

import { TABLE_COLUMNS, TABLE_GROUP_TYPES, type TableGroupType } from './table.figma'

// All values from table.figma.ts (Figma Table/Job-Title 6970:149719,
// Table/Jobs-Item 6970:150550, Table/.Subcomponents/empty 7286:190659).

const icon = (name: string) => `/dashboard/icons/${name}.svg`

/* ── Table ─────────────────────────────────────────────────────────────── */

interface TableProps extends HTMLAttributes<HTMLDivElement> {
  /** Names the table for screen readers, e.g. "Jobs". */
  'aria-label': string
  /**
   * Keeps the first column in place while the rest scrolls sideways under it,
   * at the widths for that table's columns. Give the group headers, the lead
   * cells and the second cell their pinned props too.
   */
  pinned?: keyof typeof pinnedLayout
  children: ReactNode
}

/**
 * Not in Figma (the user's call, 22 Dec): the first column never gets narrower
 * than 261px, as in the candidates table (180px on a phone), nor the chip's
 * than 200px. Below that total the table scrolls sideways. Above it the two
 * share the free width, so the first column's edge is one straight line:
 * 50% less half of what the fixed columns take over the chip's side.
 * Whole pixels, or a hovered row shows a faint seam at that edge.
 */
const pinnedLayout = {
  jobs: 'min-w-[1040px] max-sm:min-w-[959px] [--table-lead-width:round(down,50%_-_243px,1px)] max-sm:[--table-lead-width:180px]',
  templates:
    'min-w-[988px] max-sm:min-w-[907px] [--table-lead-width:round(down,50%_-_217px,1px)] max-sm:[--table-lead-width:180px]',
  // Not in Figma: everyone who has applied, with a 32px ··· at the end. The name
  // takes about a quarter and the job the rest.
  people:
    'min-w-[926px] max-sm:min-w-[832px] [--table-lead-width:max(245px,round(down,28%,1px))] max-sm:[--table-lead-width:180px]',
} as const

/** The nearest box around `el` that scrolls sideways. */
function sidewaysScroller(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowX)) return node
  }
  return null
}

/**
 * The table: groups stacked with no gap, ending in Figma's blank 56px row
 * (Table/.Subcomponents/empty), which leaves room to scroll the last row
 * clear of the floating selection bar.
 */
function Table({ pinned, children, className = '', ...props }: TableProps) {
  const table = useRef<HTMLDivElement>(null)
  // Marks the table while columns are under the pinned first one, for its
  // edge line. Set on the element, so a scroll doesn't render every row again.
  useEffect(() => {
    const scroller = pinned ? sidewaysScroller(table.current) : null
    if (!scroller) return
    const mark = () => table.current?.toggleAttribute('data-scrolled', scroller.scrollLeft > 0)
    mark()
    scroller.addEventListener('scroll', mark, { passive: true })
    return () => scroller.removeEventListener('scroll', mark)
  }, [pinned])
  return (
    <div
      ref={table}
      role="table"
      className={`group/table flex flex-col ${pinned ? pinnedLayout[pinned] : ''} ${className}`}
      {...props}
    >
      {children}
      <div aria-hidden="true" className="h-[56px] shrink-0" />
    </div>
  )
}

/** One group: its header and its rows. */
function TableGroup({ children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div role="rowgroup" className="flex flex-col" {...props}>
      {children}
    </div>
  )
}

/* ── Group header ──────────────────────────────────────────────────────── */

// Static class strings, so Tailwind sees them. Each mirrors a fill in
// TABLE_GROUP_TYPES: [rest, hover, collapsed rest, collapsed hover].
const groupFill: Record<TableGroupType, { open: string; collapsed: string }> = {
  open: {
    open: 'bg-bg-transparent-lighter hover:bg-bg-table-open',
    collapsed: 'bg-bg-table-open hover:bg-bg-table-open',
  },
  paused: {
    open: 'bg-bg-transparent-lighter hover:bg-bg-table-paused',
    collapsed: 'bg-bg-table-paused hover:bg-bg-table-paused',
  },
  closed: {
    open: 'bg-bg-transparent-lighter hover:bg-bg-table-closed',
    collapsed: 'bg-bg-table-closed hover:bg-bg-table-closed',
  },
  draft: {
    open: 'bg-bg-transparent-lighter hover:bg-bg-table-draft',
    collapsed: 'bg-bg-table-draft hover:bg-bg-table-draft',
  },
  archived: {
    open: 'bg-bg-table-archived hover:bg-bg-table-archived',
    collapsed: 'bg-bg-table-archived hover:bg-bg-table-archived',
  },
  expired: {
    open: 'bg-bg-table-expired hover:bg-bg-table-expired',
    collapsed: 'bg-bg-table-expired hover:bg-bg-table-expired',
  },
  'template-pinned': {
    open: 'bg-bg-transparent-lighter hover:bg-bg-table-template-pin',
    collapsed: 'bg-bg-table-template-pin hover:bg-bg-table-template-pin',
  },
  // Figma oddity, kept: binds bg/table/expired, and stays on
  // bg/Transparent/lighter when collapsed at rest.
  'template-others': {
    open: 'bg-bg-transparent-lighter hover:bg-bg-table-expired',
    collapsed: 'bg-bg-transparent-lighter hover:bg-bg-table-expired',
  },
}

// The hover fill as a plain class, for the docs grid's pinned Hover.
const groupFillHover: Record<TableGroupType, { open: string; collapsed: string }> = {
  open: { open: 'bg-bg-table-open', collapsed: 'bg-bg-table-open' },
  paused: { open: 'bg-bg-table-paused', collapsed: 'bg-bg-table-paused' },
  closed: { open: 'bg-bg-table-closed', collapsed: 'bg-bg-table-closed' },
  draft: { open: 'bg-bg-table-draft', collapsed: 'bg-bg-table-draft' },
  archived: { open: 'bg-bg-table-archived', collapsed: 'bg-bg-table-archived' },
  expired: { open: 'bg-bg-table-expired', collapsed: 'bg-bg-table-expired' },
  'template-pinned': { open: 'bg-bg-table-template-pin', collapsed: 'bg-bg-table-template-pin' },
  'template-others': { open: 'bg-bg-table-expired', collapsed: 'bg-bg-table-expired' },
}

const groupIcon: Record<TableGroupType, string> = {
  open: 'text-bg-table-icon-open',
  paused: 'text-bg-table-icon-paused',
  closed: 'text-bg-table-icon-closed',
  draft: 'text-bg-table-icon-draft',
  archived: 'text-bg-table-icon-archived',
  expired: 'text-bg-table-icon-expired',
  'template-pinned': 'text-bg-table-icon-template-pin',
  // Figma oddity, kept: binds bg/table/icon-expired.
  'template-others': 'text-bg-table-icon-expired',
}

// A 1px stroke along the bottom, inside, on hover only. Drawn as an inset
// shadow so it doesn't move the label.
const groupHairline = {
  open: 'hover:shadow-[inset_0_-1px_0_var(--color-border-transparent-lighter)]',
  collapsed: 'hover:shadow-[inset_0_-1px_0_var(--color-border-transparent-light)]',
}
const groupHairlineHover = {
  open: 'shadow-[inset_0_-1px_0_var(--color-border-transparent-lighter)]',
  collapsed: 'shadow-[inset_0_-1px_0_var(--color-border-transparent-light)]',
}
// The same line drawn over the header, for a pinned one: its label paints its
// own background, which would cover the inset shadow.
const LINE_OVER =
  "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-[2] after:h-px after:transition-colors after:[transition-duration:inherit] after:[transition-timing-function:inherit] after:content-['']"
const groupHairlineOver = {
  open: `relative ${LINE_OVER} hover:after:bg-border-transparent-lighter`,
  collapsed: `relative ${LINE_OVER} hover:after:bg-border-transparent-light`,
}
const groupHairlineOverHover = {
  open: `relative ${LINE_OVER} after:bg-border-transparent-lighter`,
  collapsed: `relative ${LINE_OVER} after:bg-border-transparent-light`,
}

interface TableGroupLabelProps {
  type: TableGroupType
  /** Defaults to Figma's label for the type ("Open jobs", "Pinned"…). */
  label?: string
  /** Shown after the label, on its baseline: "· 32". */
  count?: number
}

/**
 * The 14px status icon, 2px, then the group's name in Inter/Body/xS/Medium,
 * text/Secondary. A count follows 3px away, on the baseline: "·", 3px, the
 * number, in Inter/Caption/S/Regular, text/Tetiary.
 */
function TableGroupLabel({ type, label, count }: TableGroupLabelProps) {
  const spec = TABLE_GROUP_TYPES[type]
  return (
    <span className="inline-flex min-w-0 items-center gap-[2px]">
      <MaskIcon src={icon(spec.icon)} size={14} className={groupIcon[type]} />
      <span className="inline-flex min-w-0 items-baseline gap-[3px]">
        <span className="text-trim-cap truncate-cap text-body-xs font-medium text-text-secondary">
          {label ?? spec.label}
        </span>
        {count !== undefined ? (
          <span className="inline-flex shrink-0 items-baseline gap-[3px] text-caption-s font-regular text-text-tertiary">
            {/* U+00B7, not Figma's U+22C5: Inter is loaded with the Latin subset
                only, and U+22C5 would fall back to a wider system glyph. */}
            <span aria-hidden="true" className="text-trim-cap">
              ·
            </span>
            <span className="text-trim-cap">{count}</span>
          </span>
        ) : null}
      </span>
    </span>
  )
}

interface TableGroupHeaderProps {
  type: TableGroupType
  /** Defaults to Figma's label for the type. */
  label?: string
  /** How many rows the group has. Shown only while it's collapsed. */
  count: number
  /** Figma's "Show number": off hides the count when collapsed too. */
  showCount?: boolean
  collapsed: boolean
  onToggle: () => void
  /** Figma's "Show-title-items": the column labels. The first group's header carries them. */
  columns?: ReactNode
  /**
   * Pins Figma's State: for the docs grid, and in the jobs list for a group
   * that dragged rows are held over or were just dropped on.
   */
  state?: 'rest' | 'hover'
  /** Keeps the label in place while the columns scroll sideways, in a `pinned` Table. */
  pinned?: boolean
}

/**
 * Table/Job-Title, List layout: a group's header, which collapses and opens
 * the group. Figma: 6970:149719.
 */
function TableGroupHeader({
  type,
  label,
  count,
  showCount = true,
  collapsed,
  onToggle,
  columns,
  state: shown,
  pinned = false,
}: TableGroupHeaderProps) {
  // Figma: hover fades in and out over 50ms (ease in); the click that
  // collapses or opens the group takes 20ms (ease out). The click's timing
  // holds until the pointer leaves, so the next hover change is 50ms again.
  const [toggled, setToggled] = useState(false)
  const state = collapsed ? 'collapsed' : 'open'
  const hovered = shown === 'hover'
  const fill = (hovered ? groupFillHover : groupFill)[type][state]
  const hairline = pinned
    ? (hovered ? groupHairlineOverHover : groupHairlineOver)[state]
    : (hovered ? groupHairlineHover : groupHairline)[state]
  const toggle = () => {
    setToggled(true)
    onToggle()
  }

  return (
    // Not in Figma: the header sticks to the top of the scrolling area while
    // its group is in view. The opaque bg/secondary under the wash (as in
    // Figma) keeps rows from showing through. Above the rows' pinned cells (1).
    // It covers the group's drag wash, so its pinned label leaves that out.
    <div
      role="row"
      className="sticky top-0 z-[2] shrink-0 bg-bg-secondary [--table-tint:transparent]"
    >
      <div
        onPointerLeave={() => setToggled(false)}
        className={`group/table-title flex h-[32px] items-center gap-[2px] px-[16px] [--table-row-pad:16px] transition-[background-color,box-shadow] ${toggled ? 'duration-[20ms] ease-figma-out' : 'duration-[50ms] ease-figma-in'} ${fill} ${hairline}`}
      >
        <button
          type="button"
          aria-expanded={!collapsed}
          onClick={toggle}
          className={`flex h-full items-center gap-[8px] px-[2px] text-left ${pinned ? `w-(--table-lead-width) shrink-0 ${TABLE_PINNED_CELL} after:shadow-none!` : 'min-w-0 flex-1'}`}
        >
          <MaskIcon
            src={icon(collapsed ? 'chev-right-solid' : 'chev-down-solid')}
            size={10}
            className="text-text-secondary"
          />
          <TableGroupLabel
            type={type}
            label={label}
            count={collapsed && showCount ? count : undefined}
          />
          {/* The line along the foot is there on hover only. */}
          {pinned ? (
            <span
              aria-hidden="true"
              className={`${TABLE_PINNED_EDGE} ${hovered ? 'bottom-px' : 'bottom-0 group-hover/table-title:bottom-px'}`}
            />
          ) : null}
        </button>
        {/* The rest of the header toggles the group too, as it does unpinned. */}
        {pinned ? (
          <span
            aria-hidden="true"
            onClick={toggle}
            className="h-full min-w-0 flex-1 cursor-pointer"
          />
        ) : null}
        {columns}
      </div>
    </div>
  )
}

/* ── Column labels ─────────────────────────────────────────────────────── */

interface TableColumn {
  label: string
  width: number
}

interface TableColumnLabelsProps {
  /** Fixed-width columns, left to right, after the title and the hugging chip. */
  columns: readonly TableColumn[]
  /**
   * The 32px box at the end. Figma draws an 11px "···" there, with no menu;
   * pass a TableMoreButton to give it one. Empty by default.
   */
  action?: ReactNode
}

/**
 * Figma's "Show-title-items": the column labels, riding on the first group's
 * header. Each is full height, a fixed width, 12px each side.
 */
function TableColumnLabels({ columns, action }: TableColumnLabelsProps) {
  return (
    <div className="flex h-full shrink-0 items-center gap-[2px]">
      {columns.map((column) => (
        <span
          key={column.label}
          role="columnheader"
          style={{ width: column.width }}
          className="flex h-full shrink-0 items-center px-[12px]"
        >
          <span className="text-trim-cap truncate-cap text-body-xs font-medium text-text-secondary">
            {column.label}
          </span>
        </span>
      ))}
      <span className="flex h-full w-[32px] shrink-0 items-center justify-center">{action}</span>
    </div>
  )
}

/* ── Rows ──────────────────────────────────────────────────────────────── */

type TableRowLayout = 'list' | 'candidates' | 'short'

// Figma: hover fades in over 20ms (ease in) and out over 50ms (ease out).
// Selected and hovered stacks the hover fill over the blue one.
// While a menu or list opened from the row is up (its trigger has
// aria-expanded="true": the ··· menu, a right-click, Managed by), the row keeps
// its hover look, so it's clear which row the menu is for. Not in Figma (the
// user's call, 20 Dec).
const rowMotion =
  'transition-colors duration-[50ms] ease-figma-out hover:duration-[20ms] hover:ease-figma-in'
const rowFill = {
  rest: 'hover:bg-bg-transparent-light has-[[aria-expanded=true]]:bg-bg-transparent-light',
  selected:
    'bg-bg-transparent-blue-accent-lighter hover:bg-[image:linear-gradient(var(--color-bg-transparent-light),var(--color-bg-transparent-light))] has-[[aria-expanded=true]]:bg-[image:linear-gradient(var(--color-bg-transparent-light),var(--color-bg-transparent-light))]',
}
// The hover fill as a plain class, for the docs grid's pinned Hover.
const rowFillHover = {
  rest: 'bg-bg-transparent-light',
  selected:
    'bg-bg-transparent-blue-accent-lighter bg-[image:linear-gradient(var(--color-bg-transparent-light),var(--color-bg-transparent-light))]',
}
// `--table-row-pad` is the row's side padding, so the lead cell's tick box
// can reach back to the row's edge (see TableLeadCell).
const rowLayout: Record<TableRowLayout, string> = {
  list: 'h-[40px] gap-[2px] px-[16px] [--table-row-pad:16px]',
  // Table/Candidates-Item, List (9598:455262): the same row, 12px in each side.
  candidates: 'h-[40px] gap-[2px] px-[12px] [--table-row-pad:12px]',
  short: 'h-[40px] gap-[2px] px-[6px] rounded-lg-10 [--table-row-pad:6px]',
}

interface TableRowProps extends HTMLAttributes<HTMLElement> {
  selected?: boolean
  /**
   * `list` is the jobs table's row; `candidates` the candidates table's (12px
   * sides); `short` is the template picker's (10px corners, 6px sides).
   */
  layout?: TableRowLayout
  /**
   * `button` for a row that is itself the control, like the template picker's
   * radio rows (pass `role="radio"` and `aria-checked`).
   */
  as?: 'div' | 'button'
  /** Pins Figma's State for the docs grid. Leave unset in the product. */
  state?: 'rest' | 'hover'
  children: ReactNode
}

/** Table/Jobs-Item, List or short layout. Figma: 6970:150550. */
function TableRow({
  selected = false,
  layout = 'list',
  as: Component = 'div',
  role = 'row',
  state,
  className = '',
  children,
  ...props
}: TableRowProps) {
  const fill = state === 'hover' ? rowFillHover : rowFill
  return (
    <Component
      role={role}
      aria-selected={role === 'row' ? selected : undefined}
      data-state={state}
      {...(Component === 'button' ? { type: 'button' as const } : {})}
      className={`group/table-row flex shrink-0 items-center text-left ${rowLayout[layout]} ${rowMotion} ${selected ? fill.selected : fill.rest} ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}

interface TableLeadCellProps {
  /** The checkbox or radio. Hidden until the row is hovered, focused within or selected. */
  control: ReactNode
  /** Keeps the control shown. */
  selected?: boolean
  /** Stays in place while the rest of the row scrolls sideways (TABLE_PINNED_CELL). */
  pinned?: boolean
  /** `fill` takes the free width; `lead` a `pinned` Table's first-column width. */
  width?: 'fill' | 'lead'
  /** `span` inside a row rendered as a button (no cell role). */
  as?: 'div' | 'span'
  children: ReactNode
}

/** The first cell: it fills, with the control 4px before the title. */
const HIT_AREA =
  "[&_label]:before:absolute [&_label]:before:content-[''] [&_label]:before:top-[calc(50%-20px)] [&_label]:before:h-[40px] [&_label]:before:left-[calc(var(--table-row-pad,0px)*-1)] [&_label]:before:-right-[4px]"

/**
 * Keeps a row's first cell in place while the rest scrolls sideways under it.
 * Not in Figma (the user's call, 22 Dec). The rows' fills are see-through, so
 * the cell paints the card's colour (`before`) and then the row's own fill,
 * inherited so hover and ticked match to the frame (`after`), out to the
 * row's edge. Once something is under it (`data-scrolled` on the table), a
 * hairline marks its edge, drawn inside so that text doesn't show through it.
 * The row needs `--table-row-pad`, and the table the group name `table`.
 * `--table-tint` is a wash the group wears behind its rows (while rows are
 * dragged over it); an inset shadow fades it in step with the group's own.
 */
const TABLE_PINNED_CELL =
  "sticky left-[var(--table-row-pad)] z-[1] [background:inherit] before:pointer-events-none before:absolute before:inset-y-0 before:right-0 before:left-[calc(var(--table-row-pad)*-1)] before:-z-1 before:bg-bg-secondary before:shadow-[inset_0_0_0_100vmax_var(--table-tint,transparent)] before:transition-shadow before:content-[''] after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:left-[calc(var(--table-row-pad)*-1)] after:-z-1 after:[background:inherit] after:content-[''] group-data-[scrolled]/table:after:shadow-[inset_-1px_0_0_var(--color-border-transparent-light)]"

/**
 * The pinned cell's edge in a header with a line along its foot. Both lines are
 * see-through and would show a brighter spot where they cross, so this one stops
 * at the other (`bottom-px`). It takes the place of the cell's own edge
 * (`after:shadow-none!` on the cell).
 */
const TABLE_PINNED_EDGE =
  'pointer-events-none absolute top-0 right-0 w-px bg-border-transparent-light opacity-0 group-data-[scrolled]/table:opacity-100'

function TableLeadCell({
  control,
  selected = false,
  pinned = false,
  width = 'fill',
  as: Component = 'div',
  children,
}: TableLeadCellProps) {
  return (
    <Component
      role={Component === 'div' ? 'cell' : undefined}
      className={`flex h-full items-center gap-[4px] ${width === 'lead' ? 'w-(--table-lead-width) shrink-0' : 'min-w-0 flex-1'} ${pinned ? TABLE_PINNED_CELL : ''}`}
    >
      {/* Figma: 0% opacity at rest, 100% on hover or when selected, on the row's
        timing. It also shows while the row's menu is open, as the row's hover does.
        Not in Figma: the tick box (a <label>) takes clicks from the row's edge to
        the title, the row's full 40px, through an invisible ::before (the
        user's call, 20 Dec). Pointing anywhere in it shows the box's hover. */}
      <span
        className={`inline-flex shrink-0 ${HIT_AREA} transition-opacity duration-[50ms] ease-figma-out group-hover/table-row:duration-[20ms] group-hover/table-row:ease-figma-in ${selected ? 'opacity-100' : 'opacity-0 group-hover/table-row:opacity-100 group-data-[state=hover]/table-row:opacity-100 group-has-[[aria-expanded=true]]/table-row:opacity-100 has-focus-visible:opacity-100'}`}
      >
        {control}
      </span>
      {children}
    </Component>
  )
}

interface TableTitleProps {
  children: ReactNode
  /** Renders the title as a button, e.g. to open the row. Gets the click, so Shift can be read. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  /** `fill` (the List row) takes the free width; `hug` (the short row) fits the text. */
  width?: 'fill' | 'hug'
}

/** The row's title: Inter/Body/S/Medium in text/primary, 4px above and below, cut off with "…". */
function TableTitle({ children, onClick, width = 'fill' }: TableTitleProps) {
  const className = `${width === 'fill' ? 'min-w-0 flex-1' : 'min-w-0 shrink'} py-[4px] text-left text-trim-cap truncate-cap text-body-s font-medium text-text-primary`
  return onClick ? (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  ) : (
    <span className={className}>{children}</span>
  )
}

interface TableCellProps {
  /** Fixed width in px, or any CSS width. Without it the cell hugs its content. */
  width?: number | string
  /** Takes the free width with its content at the end: the cell after a `lead`-width first one. */
  fill?: boolean
  /** `span` inside a row rendered as a button (no cell role). */
  as?: 'div' | 'span'
  /** Plain text in Inter/Body/xS/Medium, text/Secondary, cut off with "…". */
  text?: ReactNode
  children?: ReactNode
}

/** Any other cell: full height, 12px each side. */
function TableCell({ width, fill = false, text, as: Component = 'div', children }: TableCellProps) {
  return (
    <Component
      role={Component === 'div' ? 'cell' : undefined}
      style={width ? { width } : undefined}
      // `isolate`: stacked avatars have their own z-order, which would otherwise
      // put them over the sticky header and the pinned first column.
      className={`isolate flex h-full min-w-0 items-center px-[12px] ${fill ? 'flex-1 justify-end' : 'shrink-0'}`}
    >
      {text !== undefined ? (
        <span className="text-trim-cap truncate-cap text-body-xs font-medium text-text-secondary">
          {text}
        </span>
      ) : (
        children
      )}
    </Component>
  )
}

interface TableMoreButtonProps {
  /** Screen reader label, e.g. "More actions for Data Analyst". */
  label: string
  /** The menu it opens is showing: keeps the hover look. */
  open?: boolean
  onOpen: (anchor: DOMRect) => void
}

/**
 * The row's more button, in its own 32px cell: a wrapped Text button at 12px
 * with an 11px ellipsis, so 23px square.
 */
function TableMoreButton({ label, open = false, onOpen }: TableMoreButtonProps) {
  return (
    <TextButton
      size="sm"
      wrapped
      underline="never"
      iconLeft={<MaskIcon src={icon('ellipsis-horizontal-solid')} size={11} />}
      iconLeftSize={11}
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={(event) => onOpen(event.currentTarget.getBoundingClientRect())}
      // Figma's more-button "clicked" state is the Text button's Hover.
      className="aria-expanded:bg-bg-transparent-light aria-expanded:text-text-primary"
    />
  )
}

/** The 32px cell the more button sits in, centred. */
function TableActionCell({ children }: { children: ReactNode }) {
  return (
    <div role="cell" className="flex h-full w-[32px] shrink-0 items-center justify-center">
      {children}
    </div>
  )
}

export {
  TABLE_COLUMNS,
  TABLE_PINNED_CELL,
  TABLE_PINNED_EDGE,
  Table,
  TableActionCell,
  TableCell,
  TableColumnLabels,
  TableGroup,
  TableGroupHeader,
  TableGroupLabel,
  TableLeadCell,
  TableMoreButton,
  TableRow,
  TableTitle,
}
export type {
  TableCellProps,
  TableColumn,
  TableColumnLabelsProps,
  TableGroupHeaderProps,
  TableGroupLabelProps,
  TableLeadCellProps,
  TableMoreButtonProps,
  TableProps,
  TableRowLayout,
  TableRowProps,
  TableTitleProps,
}
export type { TableGroupType }
