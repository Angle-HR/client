'use client'

import { useState, type PointerEvent, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor } from '@/components/jobs/floating'
import { JOB_STATUS_META } from '@/components/jobs/job-status'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  AvatarStack,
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
  FILTER_FIELDS,
  FILTER_FIELD_ORDER,
  SORT_FIELDS,
  SORT_FIELD_ORDER,
  filterOptions,
  summariseValues,
} from '@/lib/jobs/filters'

import type { AnchorRect } from '@/components/jobs/floating'
import type {
  FilterField,
  FilterOperator,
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
}

/** Search box, "Select all" and the tick-list of values for one field, in the design system's floating panel. */
function OptionsList({ field, options, values, onChange, header, subHeader }: OptionsListProps) {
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

/** The "Filter" menu: pick a field, then tick its values. Long lists replace the menu; short fixed ones (status, employment type) fly out beside it. */
function FilterMenu({ jobs, filters, anchor, align, onChange, onClose }: FilterMenuProps) {
  const [field, setField] = useState<FilterField | null>(null)
  const [query, setQuery] = useState('')
  const [flyout, setFlyout] = useState<{ field: FilterField; top: number } | null>(null)
  const place = align === 'right' ? belowRight(anchor) : belowLeft(anchor)
  const current = field ? filters.find((filter) => filter.field === field) : undefined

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
    const values = filters.find((filter) => filter.field === target)?.values ?? []
    setValues(
      target,
      values.includes(value) ? values.filter((v) => v !== value) : [...values, value],
    )
  }

  const term = query.trim().toLowerCase()
  const fields = FILTER_FIELD_ORDER.filter((key) =>
    FILTER_FIELDS[key].label.toLowerCase().includes(term),
  )
  const flyoutValues = flyout
    ? (filters.find((filter) => filter.field === flyout.field)?.values ?? [])
    : []

  // Hovering a field with a fly-out opens it beside its row; any other row closes it.
  function followPointer(event: PointerEvent<HTMLDivElement>) {
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]')
    const key = row?.id.startsWith(FIELD_ROW)
      ? (row.id.slice(FIELD_ROW.length) as FilterField)
      : null
    if (!row || !key || field) return
    if (FILTER_FIELDS[key].flyout) {
      if (flyout?.field !== key) openFlyout(key, row)
    } else if (flyout) setFlyout(null)
  }

  // The flyout hangs 6px above its row, measured from the panel.
  function openFlyout(key: FilterField, row: HTMLElement) {
    const panelTop = row.closest('[data-floating-panel]')?.getBoundingClientRect().top ?? 0
    setFlyout({ field: key, top: row.getBoundingClientRect().top - panelTop - 6 })
  }

  return (
    <Floating anchor={anchor} place={place} onClose={onClose} focusFirstItem={false}>
      {field ? (
        <OptionsList
          field={field}
          options={filterOptions(jobs, field)}
          values={current?.values ?? []}
          onChange={(values) => setValues(field, values)}
          header={
            <FloatingHeader
              title={FILTER_FIELDS[field].label.replace('…', '')}
              navigation="back"
              navigationLabel="Back to filters"
              onNavigate={() => setField(null)}
            />
          }
          subHeader={
            <FloatingSubHeader underline>{FILTER_FIELDS[field].operatorLabel}</FloatingSubHeader>
          }
        />
      ) : (
        <>
          <FloatingInput
            width={220}
            header={<FloatingHeader title="Filter" navigation="close" onNavigate={onClose} />}
            search={
              <FloatingInputSearch
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter by…"
                aria-label="Find a filter"
              />
            }
            listProps={{ 'aria-label': 'Filter by' }}
            onPointerMove={followPointer}
          >
            <FloatingInputSection>
              {fields.map((key) => {
                const config = FILTER_FIELDS[key]
                const count = filters.find((filter) => filter.field === key)?.values.length ?? 0
                const row = {
                  id: `${FIELD_ROW}${key}`,
                  icon: <DashboardIcon name={config.icon} size={14} />,
                  mainText: config.label,
                  // How many values the field is filtered by.
                  subText: count > 0 ? String(count) : undefined,
                  subTextAlignment: 'right' as const,
                }
                return config.flyout ? (
                  <ListItemDefault
                    key={key}
                    {...row}
                    state={flyout?.field === key ? 'hover' : undefined}
                    onClick={(event) => openFlyout(key, event.currentTarget)}
                  />
                ) : (
                  <ListItemWithIcon
                    key={key}
                    {...row}
                    trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                    onClick={() => setField(key)}
                  />
                )
              })}
              {fields.length === 0 ? <NoMatches /> : null}
            </FloatingInputSection>
          </FloatingInput>

          {flyout ? (
            <FloatingInput
              width={165}
              style={{ top: flyout.top }}
              className="absolute right-full"
              listProps={{
                'aria-label': FILTER_FIELDS[flyout.field].label,
                'aria-multiselectable': true,
              }}
            >
              <FloatingInputSection>
                {filterOptions(jobs, flyout.field).map((option) => (
                  <ListItemSelected
                    key={option.value}
                    size={32}
                    withIcon={Boolean(option.status)}
                    icon={
                      option.status ? (
                        <DashboardIcon name={JOB_STATUS_META[option.status].icon} size={14} />
                      ) : undefined
                    }
                    mainText={option.label}
                    selected={flyoutValues.includes(option.value)}
                    onClick={() => toggleValue(flyout.field, option.value)}
                  />
                ))}
              </FloatingInputSection>
            </FloatingInput>
          ) : null}
        </>
      )}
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

/** The "Sort by" menu: a field list, then the direction. */
function SortMenu({ sort, anchor, onChange, onClose }: SortMenuProps) {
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
              onClick={() => onChange({ field: key, direction: sort?.direction ?? 'asc' })}
            />
          ))}
        </FloatingInputSection>
        <DirectionRows
          direction={sort?.direction ?? null}
          onPick={(direction) => onChange({ field: sort?.field ?? 'datePosted', direction })}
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
                {filter.operator === 'is'
                  ? config.operatorLabel
                  : filter.operator === 'and'
                    ? 'and'
                    : `not ${config.operatorLabel}`}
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
          className="flex h-[22px] shrink-0 cursor-pointer items-center gap-[2px] rounded-sm-6 px-[6px] text-body-xs leading-19_2 text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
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
        className="flex h-[22px] shrink-0 cursor-pointer items-center rounded-sm-6 px-[6px] text-body-xs leading-19_2 text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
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
    const config = FILTER_FIELDS[filter.field]
    // The design lists six conditions. "By", "To" and "On" are the plain
    // match under each field's own preposition, so they behave as "Is".
    const operators: { key: string; value: FilterOperator; label: string }[] = [
      { key: 'is', value: 'is', label: 'Is' },
      { key: 'isNot', value: 'isNot', label: 'Is not' },
      { key: 'and', value: 'and', label: 'And' },
      { key: 'by', value: 'is', label: 'By' },
      { key: 'to', value: 'is', label: 'To' },
      { key: 'on', value: 'is', label: 'On' },
    ]
    const activeKey =
      filter.operator === 'is'
        ? (operators.find((o) => o.label.toLowerCase() === config.operatorLabel)?.key ?? 'is')
        : filter.operator
    return (
      <Floating anchor={popover.anchor} place={belowSegment(popover.anchor)} onClose={onClose}>
        <FloatingInput width={220} listProps={{ 'aria-label': 'Condition' }}>
          <FloatingInputSection>
            {operators.map((operator) => (
              <ListItemSelected
                key={operator.key}
                mainText={operator.label}
                withIcon={false}
                selected={activeKey === operator.key}
                onClick={() => {
                  update({ operator: operator.value })
                  onClose()
                }}
              />
            ))}
          </FloatingInputSection>
        </FloatingInput>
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

export { FilterBar, FilterPopovers }
export type { FilterPopover }
