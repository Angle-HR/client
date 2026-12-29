'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  FLYOUT_AIM_MS,
  Floating,
  clampLeft,
  headingInto,
  sideListSide,
  toAnchor,
  usePointerTrail,
} from '@/components/jobs/floating'
import { JOB_STATUS_META } from '@/components/jobs/job-status'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  Avatar,
  AvatarStack,
  Calendar,
  ListItemDefault,
  ListItemMultiSelect,
  ListItemSelected,
  ListItemWithIcon,
} from '@/components/ui'
import {
  FilterLogic,
  FilterSelection,
  FilteringItem,
  SortItem,
  SortSelection,
} from '@/components/ui/filter'
import { FILTER_MENU, FILTER_SEGMENT } from '@/components/ui/filter/filter.figma'
import {
  FloatingHeader,
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
  FloatingSubHeader,
} from '@/components/ui/floating-input'
import {
  FLOATING_PANEL,
  FLOATING_SEARCH_LAYOUT,
} from '@/components/ui/floating-input/floating-input.figma'
import {
  FILTER_FIELDS,
  FILTER_FIELD_ORDER,
  SORT_FIELDS,
  SORT_FIELD_ORDER,
  conditionLabel,
  filterOperators,
  filterOptions,
  summariseValues,
} from '@/lib/jobs/filters'

import type { AnchorRect } from '@/components/jobs/floating'
import type {
  FilterField,
  FilterOption,
  JobFilter,
  JobSort,
  SortDirection,
} from '@/lib/jobs/filters'
import type { Job } from '@/lib/jobs/types'

/**
 * Filter and sort controls for the jobs list. Figma: "Search, Filtering and
 * Sorting" (8440:566101) — the Filter and Sort menus, the value and operator
 * pickers, and the chip row that appears under the search field once a filter
 * or sort is set.
 */

const sentenceCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Which popover is open, and what it is anchored to. */
type FilterPopover =
  | { type: 'filter-menu'; anchor: AnchorRect; align: 'left' | 'right' }
  | { type: 'sort-menu'; anchor: AnchorRect }
  | { type: 'values'; index: number; anchor: AnchorRect }
  | { type: 'operator'; index: number; anchor: AnchorRect }
  | { type: 'direction'; anchor: AnchorRect }

// Field rows' ids, so a hover can tell which field it is over.
const FIELD_ROW = 'job-filter-field-'

/** Below the trigger, right edges aligned — where the design hangs the Filter and Sort menus. */
const belowRight = (anchor: AnchorRect) => (size: { width: number }) => ({
  top: anchor.bottom + 3,
  left: clampLeft(anchor.right - size.width, size.width),
})

/** Below the trigger, left edges aligned. */
const belowLeft = (anchor: AnchorRect) => (size: { width: number }) => ({
  top: anchor.bottom + 2,
  left: clampLeft(anchor.left, size.width),
})
// Under a chip's segment: Figma's Filter-selection, Filter-logic and
// Sort-selection put their menu 25px below the 22px segment's top, so 3px
// under it, left edges level (FILTER_MENU).
const belowSegment = (anchor: AnchorRect) => (size: { width: number }) => ({
  top: anchor.bottom + FILTER_MENU.top - FILTER_SEGMENT.height,
  left: clampLeft(anchor.left, size.width),
})

function OptionVisual({ option, onChip = false }: { option: FilterOption; onChip?: boolean }) {
  if (option.status) {
    return (
      <span className={`inline-flex ${JOB_STATUS_META[option.status].iconClass}`}>
        <DashboardIcon name={JOB_STATUS_META[option.status].icon} size={14} />
      </span>
    )
  }
  if (option.avatarColour) {
    return (
      <PersonAvatar
        person={{ name: option.label, colour: option.avatarColour, avatarUrl: option.avatarUrl }}
        size={onChip ? 14 : 16}
        circular={onChip}
      />
    )
  }
  return null
}

interface OptionsListProps {
  field: FilterField
  options: FilterOption[]
  values: string[]
  onChange: (values: string[]) => void
  /** A `FloatingHeader`, for the filter menu's second page. */
  header?: ReactNode
  /** A `FloatingSubHeader`, under the header. */
  subHeader?: ReactNode
  /** Off for a list opened by hovering its row: the pointer mustn't move focus. */
  autoFocusSearch?: boolean
}

/** Search box, "Select all" and the tick-list of values for one field, in the design system's floating panel. */
function OptionsList({
  field,
  options,
  values,
  onChange,
  header,
  subHeader,
  autoFocusSearch = true,
}: OptionsListProps) {
  const [query, setQuery] = useState('')
  const config = FILTER_FIELDS[field]
  const term = query.trim().toLowerCase()
  const shown = term
    ? options.filter((option) => option.label.toLowerCase().includes(term))
    : options
  const allSelected = shown.length > 0 && shown.every((option) => values.includes(option.value))

  function toggle(value: string) {
    onChange(values.includes(value) ? values.filter((v) => v !== value) : [...values, value])
  }

  function toggleAll() {
    const shownValues = shown.map((option) => option.value)
    onChange(
      allSelected
        ? values.filter((value) => !shownValues.includes(value))
        : [...new Set([...values, ...shownValues])],
    )
  }

  return (
    <FloatingInput
      width={220}
      maxHeight={304}
      header={header}
      subHeader={subHeader}
      autoFocusSearch={autoFocusSearch}
      search={
        config.searchable ? (
          <FloatingInputSearch
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`${config.label.replace('…', '')}…`}
            aria-label={`Search ${config.label}`}
          />
        ) : undefined
      }
      listProps={{ 'aria-label': config.label, 'aria-multiselectable': true }}
    >
      <FloatingInputSection>
        {config.searchable && shown.length > 1 ? (
          <ListItemMultiSelect
            withIcon={false}
            mainText="Select all"
            selected={allSelected}
            onChange={toggleAll}
          />
        ) : null}
        {shown.map((option) => (
          <ListItemMultiSelect
            key={option.value}
            icon={<OptionVisual option={option} />}
            withIcon={Boolean(option.status || option.avatarColour)}
            mainText={option.label}
            selected={values.includes(option.value)}
            onChange={() => toggle(option.value)}
          />
        ))}
        {shown.length === 0 ? <NoMatches /> : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

/**
 * The end of a Filter menu row once the field has values. Figma's dev note on
 * the filter sheet (8440:567147): a selection shows how many, and a single
 * person shows their avatar. Both are Figma's 14px avatar/avatar: circular,
 * Grey and Text for the count (8440:567146), the photo for one person (8440:567132).
 */
function RowBadge({ jobs, field, values }: { jobs: Job[]; field: FilterField; values: string[] }) {
  if (values.length === 0) return null
  const person =
    values.length === 1
      ? filterOptions(jobs, field).find(
          (option) => option.value === values[0] && option.avatarColour,
        )
      : undefined
  if (person) return <OptionVisual option={person} onChip />
  return (
    <Avatar
      size={14}
      circular
      colour="grey"
      type="initials"
      text={String(values.length)}
      aria-label={`${values.length} chosen`}
    />
  )
}

/**
 * The Created on calendar. Figma (8440:567016): a 266px panel holding the bare,
 * Loose calendar 4px in. A calendar isn't a list, so its wrapper is a group.
 */
function CreatedOnPanel({
  value,
  onPick,
  header,
  subHeader,
}: {
  value?: string
  onPick: (isoDate: string) => void
  header?: ReactNode
  subHeader?: ReactNode
}) {
  return (
    <FloatingInput
      width={266}
      header={header}
      subHeader={subHeader}
      listProps={{ role: 'group', 'aria-label': 'Created on', tabIndex: -1 }}
    >
      <div className="px-[4px] pt-[4px]">
        <Calendar wrapped={false} spacing="loose" value={value} onSelect={onPick} />
      </div>
    </FloatingInput>
  )
}

/** The row an empty search leaves: the design system's disabled list item. */
function NoMatches() {
  return <ListItemDefault withIcon={false} mainText="No matches" disabled />
}

interface FilterMenuProps {
  jobs: Job[]
  filters: JobFilter[]
  anchor: AnchorRect
  align: 'left' | 'right'
  onChange: (filters: JobFilter[]) => void
  onClose: () => void
}

// Not in Figma, where only Status and Employment type fly out and the long
// lists replace the menu: every field opens beside the menu as the pointer
// reaches its row (the user's calls, 20 Dec: on hover, then at once, so going
// up and down the menu feels snappy). Only a pointer heading into the open
// list holds it, for FLYOUT_AIM_MS, so it can cut across the rows on its way.
// Keeps a long list off the foot of the window.
const VIEWPORT_MARGIN = 8

/** The middle of a fly-out's search, from the list's top: 1px padding and half the 36px search. */
const FIRST_ROW_MIDDLE = FLOATING_PANEL.padding.top + FLOATING_SEARCH_LAYOUT.inPanelHeight / 2

/**
 * The "Filter" menu: pick a field, then tick its values. Figma's filter sheet
 * (8440:566828): no search box in the menu, and each field's values beside it.
 * Status and Employment type use Figma's 178px fly-out (8440:566839); the
 * longer lists use its 220px list page (8440:566853) without the Back header,
 * and Created on its calendar (8440:567016).
 */
function FilterMenu({ jobs, filters, anchor, align, onChange, onClose }: FilterMenuProps) {
  // `rowMiddle`: the middle of the row that opened the list, from the menu's top.
  const [flyout, setFlyout] = useState<{ field: FilterField; rowMiddle: number } | null>(null)
  const [flyQuery, setFlyQuery] = useState('')
  // Bumped by a click or Enter on a row, to move focus into its list.
  const [focusFlyout, setFocusFlyout] = useState(0)
  const flyoutRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const place = align === 'right' ? belowRight(anchor) : belowLeft(anchor)
  const valuesOf = (target: FilterField) =>
    filters.find((filter) => filter.field === target)?.values ?? []

  function setValues(target: FilterField, values: string[]) {
    const existing = filters.find((filter) => filter.field === target)
    if (existing) {
      // Unticking the last value removes the filter rather than leaving an empty chip.
      onChange(
        values.length === 0
          ? filters.filter((filter) => filter.field !== target)
          : filters.map((filter) => (filter.field === target ? { ...filter, values } : filter)),
      )
    } else if (values.length > 0) {
      onChange([...filters, { field: target, operator: 'is', values }])
    }
  }

  function toggleValue(target: FilterField, value: string) {
    const values = valuesOf(target)
    setValues(
      target,
      values.includes(value) ? values.filter((v) => v !== value) : [...values, value],
    )
  }

  const flyTerm = flyQuery.trim().toLowerCase()
  const flyOptions =
    flyout && FILTER_FIELDS[flyout.field].flyout
      ? filterOptions(jobs, flyout.field).filter((option) =>
          option.label.toLowerCase().includes(flyTerm),
        )
      : []

  const cancelTimer = () => clearTimeout(timer.current)
  useEffect(() => cancelTimer, [])
  const trail = usePointerTrail()

  // The fly-out sits flush with the menu, its first row level with the row
  // that opened it (the user's call, 20 Dec). Figma hangs it 20px below the
  // row's top instead (8440:566839 by Status, 8440:567080 by Employment type).
  function openFlyout(key: FilterField, row: HTMLElement) {
    cancelTimer()
    if (flyout?.field === key) return
    const panelTop = row.closest('[data-floating-panel]')?.getBoundingClientRect().top ?? 0
    const rect = row.getBoundingClientRect()
    setFlyout({ field: key, rowMiddle: rect.top - panelTop + rect.height / 2 })
    setFlyQuery('')
  }

  // Reaching a row opens its list; a tap's click does the work instead.
  function followPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') return
    const { from, to } = trail(event)
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]')
    const key = row?.id.startsWith(FIELD_ROW)
      ? (row.id.slice(FIELD_ROW.length) as FilterField)
      : null
    if (!row || !key) return
    cancelTimer()
    if (flyout?.field === key) return
    const open = flyoutRef.current?.getBoundingClientRect()
    if (flyout && open && headingInto(from, to, open)) {
      // On its way into the open list: switch only if it stops here.
      timer.current = setTimeout(() => openFlyout(key, row), FLYOUT_AIM_MS)
    } else openFlyout(key, row)
  }

  // Before it paints: the list's first row (its search, or Created on's
  // "Select date") goes level with the row that opened it. A long list opened
  // by a low row would then run off the window: lift it, but never above the
  // window's top.
  useLayoutEffect(() => {
    const box = flyoutRef.current
    if (!box || !flyout) return
    const first = box.querySelector('[data-floating-panel]')?.firstElementChild
    const firstRect = first?.getBoundingClientRect()
    const firstMiddle = firstRect
      ? firstRect.top - box.getBoundingClientRect().top + firstRect.height / 2
      : FIRST_ROW_MIDDLE
    const top = flyout.rowMiddle - firstMiddle
    box.style.top = `${top}px`
    // In front, to the right, when the window has room for it; else the left.
    const panel = box.parentElement?.querySelector('[data-floating-panel]')?.getBoundingClientRect()
    const side = panel ? sideListSide(panel, box.offsetWidth) : 'right'
    box.style.left = side === 'right' ? '100%' : ''
    box.style.right = side === 'left' ? '100%' : ''
    // Neither side has room (a narrow window): slide it back inside the window,
    // over the menu, rather than cut it off at the edge.
    const across = box.getBoundingClientRect()
    const shift =
      across.left < VIEWPORT_MARGIN
        ? VIEWPORT_MARGIN - across.left
        : Math.min(0, window.innerWidth - VIEWPORT_MARGIN - across.right)
    box.style.translate = shift ? `${shift}px 0` : ''
    const rect = box.getBoundingClientRect()
    const over = rect.bottom - (window.innerHeight - VIEWPORT_MARGIN)
    if (over > 0) {
      const lift = Math.min(over, rect.top - VIEWPORT_MARGIN)
      if (lift > 0) box.style.top = `${top - lift}px`
    }
  }, [flyout])

  // A click or Enter moves focus into the list, so the keyboard can reach it.
  useEffect(() => {
    if (!focusFlyout) return
    flyoutRef.current
      ?.querySelector<HTMLElement>('input, [role="option"]:not([aria-disabled="true"]), button')
      ?.focus()
  }, [focusFlyout])

  function openByClick(key: FilterField, row: HTMLElement) {
    openFlyout(key, row)
    setFocusFlyout((count) => count + 1)
  }

  function flyoutPanel(key: FilterField) {
    if (key === 'createdOn')
      return (
        <CreatedOnPanel
          value={valuesOf(key)[0]}
          onPick={(isoDate) => setValues(key, [isoDate])}
          subHeader={<FloatingSubHeader underline>Select date</FloatingSubHeader>}
        />
      )
    if (!FILTER_FIELDS[key].flyout)
      return (
        <OptionsList
          // A fresh list (and search) for each field.
          key={key}
          field={key}
          options={filterOptions(jobs, key)}
          values={valuesOf(key)}
          onChange={(values) => setValues(key, values)}
          autoFocusSearch={false}
        />
      )
    // Figma's fly-out: 178px, a search box, then tick boxes (8440:566839).
    return (
      <FloatingInput
        width={178}
        // Hovering a row mustn't move focus; a click does (see focusFlyout).
        autoFocusSearch={false}
        search={
          <FloatingInputSearch
            value={flyQuery}
            onChange={(event) => setFlyQuery(event.target.value)}
            placeholder="Search…"
            aria-label={`Search ${FILTER_FIELDS[key].label}`}
          />
        }
        listProps={{
          'aria-label': FILTER_FIELDS[key].label,
          'aria-multiselectable': true,
        }}
      >
        <FloatingInputSection>
          {flyOptions.map((option) => (
            <ListItemMultiSelect
              key={option.value}
              icon={<OptionVisual option={option} />}
              withIcon={Boolean(option.status)}
              mainText={option.label}
              selected={valuesOf(key).includes(option.value)}
              onChange={() => toggleValue(key, option.value)}
            />
          ))}
          {flyOptions.length === 0 ? <NoMatches /> : null}
        </FloatingInputSection>
      </FloatingInput>
    )
  }

  return (
    <Floating
      anchor={anchor}
      place={place}
      onClose={onClose}
      focusFirstItem={false}
      entrance="fade"
    >
      <FloatingInput
        width={220}
        header={<FloatingHeader title="Filter" navigation="close" onNavigate={onClose} />}
        listProps={{ 'aria-label': 'Filter by' }}
        onPointerMove={followPointer}
      >
        <FloatingInputSection>
          {FILTER_FIELD_ORDER.map((key) => {
            const config = FILTER_FIELDS[key]
            const badge = <RowBadge jobs={jobs} field={key} values={valuesOf(key)} />
            const row = {
              id: `${FIELD_ROW}${key}`,
              icon: <DashboardIcon name={config.icon} size={14} />,
              mainText: config.label,
              onClick: (event: MouseEvent<HTMLElement>) => openByClick(key, event.currentTarget),
            }
            return config.flyout ? (
              <ListItemDefault
                key={key}
                {...row}
                trailingVisual={valuesOf(key).length > 0 ? badge : undefined}
                state={flyout?.field === key ? 'hover' : undefined}
              />
            ) : (
              <ListItemWithIcon
                key={key}
                {...row}
                avatar={valuesOf(key).length > 0 ? badge : undefined}
                trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                state={flyout?.field === key ? 'hover' : undefined}
              />
            )
          })}
        </FloatingInputSection>
      </FloatingInput>

      {flyout ? (
        // Boxless: it only stops a pending switch once the pointer is in the list.
        <div
          ref={flyoutRef}
          onPointerEnter={cancelTimer}
          // Its side is picked before it paints (see the layout effect above).
          className="absolute"
          style={{ top: flyout.rowMiddle - FIRST_ROW_MIDDLE }}
        >
          {flyoutPanel(flyout.field)}
        </div>
      ) : null}
    </Floating>
  )
}

interface SortMenuProps {
  sort: JobSort | null
  anchor: AnchorRect
  onChange: (sort: JobSort | null) => void
  onClose: () => void
}

function DirectionRows({
  direction,
  onPick,
}: {
  direction: SortDirection | null
  onPick: (d: SortDirection) => void
}) {
  const rows: { value: SortDirection; label: string; icon: string }[] = [
    { value: 'asc', label: 'Ascending Order', icon: 'bars-arrow-up-solid' },
    { value: 'desc', label: 'Descending Order', icon: 'bars-arrow-down-solid' },
  ]
  return (
    <FloatingInputSection>
      {rows.map((row) => (
        <ListItemSelected
          key={row.value}
          icon={<DashboardIcon name={row.icon} size={14} />}
          mainText={row.label}
          selected={direction === row.value}
          onClick={() => onPick(row.value)}
        />
      ))}
    </FloatingInputSection>
  )
}

/**
 * The "Sort by" menu: a field list, then the direction. Figma's Table Sorting
 * flow (8440:567170 → 567231): Ascending is ticked before anything is sorted,
 * and picking a field sorts by it and closes the menu.
 */
function SortMenu({ sort, anchor, onChange, onClose }: SortMenuProps) {
  // The direction to use once a field is picked, while nothing is sorted yet.
  const [pending, setPending] = useState<SortDirection>(sort?.direction ?? 'asc')
  const direction = sort?.direction ?? pending
  return (
    <Floating anchor={anchor} place={belowRight(anchor)} onClose={onClose}>
      <FloatingInput
        width={220}
        header={<FloatingHeader title="Sort by" navigation="close" onNavigate={onClose} />}
        listProps={{ 'aria-label': 'Sort by' }}
      >
        <FloatingInputSection border>
          {SORT_FIELD_ORDER.map((key) => (
            <ListItemSelected
              key={key}
              icon={<DashboardIcon name={SORT_FIELDS[key].icon} size={14} />}
              mainText={SORT_FIELDS[key].label}
              selected={sort?.field === key}
              onClick={() => {
                onChange({ field: key, direction })
                onClose()
              }}
            />
          ))}
        </FloatingInputSection>
        <DirectionRows
          direction={direction}
          onPick={(next) => {
            // With nothing sorted the direction waits for a field; Figma has
            // no state for this, so the menu stays open for the pick.
            if (!sort) return setPending(next)
            onChange({ ...sort, direction: next })
            onClose()
          }}
        />
      </FloatingInput>
    </Floating>
  )
}

interface FilterBarProps {
  jobs: Job[]
  filters: JobFilter[]
  sort: JobSort | null
  onFiltersChange: (filters: JobFilter[]) => void
  onSortChange: (sort: JobSort | null) => void
  onOpen: (popover: FilterPopover) => void
  /** The popover that's open, so its segment shows Figma's Open fill. */
  popover?: FilterPopover | null
}

/**
 * The chip row under the search field. Renders nothing until a filter or sort
 * is set. The chips are Figma's Input/Filtering-item and Input/Sort-item
 * (components/ui/filter).
 */
function FilterBar({
  jobs,
  filters,
  sort,
  onFiltersChange,
  onSortChange,
  onOpen,
  popover = null,
}: FilterBarProps): ReactNode {
  if (filters.length === 0 && !sort) return null

  const isOpen = (type: FilterPopover['type'], index?: number) =>
    popover?.type === type &&
    (index === undefined || ('index' in popover && popover.index === index))

  return (
    <div className="flex items-start gap-[12px]">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-[8px]">
        {sort ? (
          <>
            <SortItem aria-label="Sort" onRemove={() => onSortChange(null)}>
              <SortSelection
                order={sort.direction === 'asc' ? 'ascending' : 'descending'}
                aria-haspopup="menu"
                open={isOpen('direction')}
                onClick={(event) =>
                  onOpen({
                    type: 'direction',
                    anchor: toAnchor(event.currentTarget.getBoundingClientRect()),
                  })
                }
              >
                {SORT_FIELDS[sort.field].label}
              </SortSelection>
            </SortItem>
            {filters.length > 0 ? (
              <span aria-hidden="true" className="h-[12px] w-[1.5px] shrink-0 bg-border-light" />
            ) : null}
          </>
        ) : null}

        {filters.map((filter, index) => {
          const config = FILTER_FIELDS[filter.field]
          const options = filterOptions(jobs, filter.field)
          const only =
            filter.values.length === 1
              ? options.find((option) => option.value === filter.values[0])
              : undefined
          const people = options.filter(
            (option) => option.avatarColour && filter.values.includes(option.value),
          )
          // One value shows its own avatar or status glyph; several people
          // show as Figma's 14px avatar-stack: two faces, then the "more" tile.
          // A status is Figma's Icon segment: the glyph in text/Tetiary.
          const visual = only?.status ? (
            <DashboardIcon name={JOB_STATUS_META[only.status].icon} size={14} />
          ) : only ? (
            <OptionVisual option={only} onChip />
          ) : people.length > 0 ? (
            <AvatarStack size={14} maxVisible={2}>
              {people.map((person) => (
                <OptionVisual key={person.value} option={person} onChip />
              ))}
            </AvatarStack>
          ) : undefined
          return (
            <FilteringItem
              key={filter.field}
              aria-label={`${config.label} filter`}
              removeLabel={`Remove ${config.label} filter`}
              onRemove={() => onFiltersChange(filters.filter((_, i) => i !== index))}
            >
              <FilterSelection
                kind="icon"
                hoverable={false}
                visual={<DashboardIcon name={config.icon} size={14} />}
              >
                {config.chipLabel}
              </FilterSelection>
              <FilterLogic
                aria-haspopup="menu"
                aria-label={`Change condition for ${config.label}`}
                open={isOpen('operator', index)}
                onClick={(event) =>
                  onOpen({
                    type: 'operator',
                    index,
                    anchor: toAnchor(event.currentTarget.getBoundingClientRect()),
                  })
                }
              >
                {conditionLabel(filter.field, filter.operator)}
              </FilterLogic>
              <FilterSelection
                kind={only?.status ? 'icon' : 'avatar'}
                visual={visual}
                aria-haspopup="listbox"
                open={isOpen('values', index)}
                onClick={(event) =>
                  onOpen({
                    type: 'values',
                    index,
                    anchor: toAnchor(event.currentTarget.getBoundingClientRect()),
                  })
                }
              >
                {summariseValues(options, filter.values)}
              </FilterSelection>
            </FilteringItem>
          )
        })}

        <button
          type="button"
          aria-haspopup="menu"
          onClick={(event) =>
            onOpen({
              type: 'filter-menu',
              align: 'left',
              anchor: toAnchor(event.currentTarget.getBoundingClientRect()),
            })
          }
          className="flex h-[22px] shrink-0 items-center gap-[2px] rounded-sm-6 px-[6px] text-body-xs leading-19_2 text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
        >
          <DashboardIcon name="plus-outline" size={10} />
          Add filter
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          onFiltersChange([])
          onSortChange(null)
        }}
        className="flex h-[22px] shrink-0 items-center rounded-sm-6 px-[6px] text-body-xs leading-19_2 text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
      >
        Clear
      </button>
    </div>
  )
}

interface FilterPopoversProps {
  popover: FilterPopover | null
  jobs: Job[]
  filters: JobFilter[]
  sort: JobSort | null
  onFiltersChange: (filters: JobFilter[]) => void
  onSortChange: (sort: JobSort | null) => void
  onClose: () => void
}

/** Renders whichever filter or sort popover is open. */
function FilterPopovers({
  popover,
  jobs,
  filters,
  sort,
  onFiltersChange,
  onSortChange,
  onClose,
}: FilterPopoversProps): ReactNode {
  if (!popover) return null

  if (popover.type === 'filter-menu') {
    return (
      <FilterMenu
        jobs={jobs}
        filters={filters}
        anchor={popover.anchor}
        align={popover.align}
        onChange={onFiltersChange}
        onClose={onClose}
      />
    )
  }

  if (popover.type === 'sort-menu') {
    return (
      <SortMenu sort={sort} anchor={popover.anchor} onChange={onSortChange} onClose={onClose} />
    )
  }

  if (popover.type === 'direction') {
    return (
      <Floating anchor={popover.anchor} place={belowSegment(popover.anchor)} onClose={onClose}>
        <FloatingInput width={220} listProps={{ 'aria-label': 'Sort direction' }}>
          <DirectionRows
            direction={sort?.direction ?? null}
            onPick={(direction) => {
              if (sort) onSortChange({ ...sort, direction })
              onClose()
            }}
          />
        </FloatingInput>
      </Floating>
    )
  }

  const filter = filters[popover.index]
  if (!filter) return null
  const update = (patch: Partial<JobFilter>) =>
    onFiltersChange(filters.map((f, i) => (i === popover.index ? { ...f, ...patch } : f)))

  if (popover.type === 'operator') {
    // Figma lists six conditions for every field; this lists the ones that
    // differ for this field, worded as on its chip (see filterOperators).
    return (
      <Floating anchor={popover.anchor} place={belowSegment(popover.anchor)} onClose={onClose}>
        <FloatingInput width={220} listProps={{ 'aria-label': 'Condition' }}>
          <FloatingInputSection>
            {filterOperators(filter.field).map((operator) => (
              <ListItemSelected
                key={operator}
                mainText={sentenceCase(conditionLabel(filter.field, operator))}
                withIcon={false}
                selected={filter.operator === operator}
                onClick={() => {
                  update({ operator })
                  onClose()
                }}
              />
            ))}
          </FloatingInputSection>
        </FloatingInput>
      </Floating>
    )
  }

  if (filter.field === 'createdOn') {
    return (
      <Floating anchor={popover.anchor} place={belowSegment(popover.anchor)} onClose={onClose}>
        <CreatedOnPanel
          value={filter.values[0]}
          onPick={(isoDate) => {
            update({ values: [isoDate] })
            onClose()
          }}
        />
      </Floating>
    )
  }

  return (
    <Floating
      anchor={popover.anchor}
      place={belowSegment(popover.anchor)}
      onClose={onClose}
      focusFirstItem={false}
    >
      <OptionsList
        field={filter.field}
        options={filterOptions(jobs, filter.field)}
        values={filter.values}
        onChange={(values) => {
          // Unticking the last value removes the chip and closes the picker.
          if (values.length === 0) {
            onFiltersChange(filters.filter((_, i) => i !== popover.index))
            onClose()
          } else update({ values })
        }}
      />
    </Floating>
  )
}

export { FilterBar, FilterMenu, FilterPopovers }
export type { FilterPopover }
