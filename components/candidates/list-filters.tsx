'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type RefObject,
} from 'react'

import { TOGGLES, belowRight } from '@/components/applications/filter-menu'
import { StageAvatar } from '@/components/applications/stage-chip'
import { TAG_UI_COLOR } from '@/components/applications/tag-pill'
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
import {
  Avatar,
  ListItemDefault,
  ListItemMultiSelect,
  ListItemSelected,
  ListItemWithIcon,
  TextButton,
} from '@/components/ui'
import { FilterLogic, FilterSelection, FilteringItem } from '@/components/ui/filter'
import { FILTER_MENU, FILTER_SEGMENT } from '@/components/ui/filter/filter.figma'
import {
  FloatingHeader,
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { sourceLabel } from '@/lib/applications/activity-log'
import {
  NO_LIST_FILTERS,
  RANGES,
  SORTS,
  filterCount,
  hasStageFilter,
  toggled,
  type CandidateListFilters,
  type CandidateListSort,
  type CandidateListView,
  type CandidateTab,
  type ListToggle,
} from '@/lib/candidates/view'

import type { AnchorRect } from '@/components/jobs/floating'
import type { Tag } from '@/lib/applications/pipeline'
import type { StageChipKind } from '@/lib/applications/stages'
import type { CandidateOptions } from '@/lib/candidates/api'

type Field = 'jobs' | 'stages' | 'sources' | 'applied' | 'tags'

const FIELDS: Record<Field, { label: string; icon: string; width: number }> = {
  // Job titles are long: the jobs filter's 220px list. The rest use its 178px one (8440:566839).
  jobs: { label: 'Job', icon: 'briefcase-solid', width: 220 },
  stages: { label: 'Stage', icon: 'queue-list-solid', width: 178 },
  sources: { label: 'Source', icon: 'globe-alt-solid', width: 178 },
  applied: { label: 'Applied date', icon: 'calendar-solid', width: 178 },
  tags: { label: 'Tag', icon: 'tag-solid', width: 178 },
}
const FIELD_ORDER = Object.keys(FIELDS) as Field[]
/** As on a job's candidates page, but for With links: the list of everyone doesn't have them. */
const ONLY = TOGGLES.filter(
  (toggle): toggle is Extract<(typeof TOGGLES)[number], { key: ListToggle }> =>
    toggle.key !== 'withLinks',
)
/** What the long lists are searched for. */
const SEARCHED: Partial<Record<Field, string>> = { jobs: 'jobs', tags: 'tags' }
const FIELD_ROW = 'candidates-filter-'
const MENU_WIDTH = 220
const EDGE = 8

interface Option {
  value: string
  label: string
  stage?: StageChipKind
  tag?: Tag['color']
}

/** What the candidates have, and the company's tags. */
type ListOptions = CandidateOptions & { tags: ReadonlyArray<Tag> }

interface FilterProps {
  tab: CandidateTab
  value: CandidateListFilters
  options: ListOptions | undefined
  onChange: (value: CandidateListFilters) => void
}

/** A field's choices. The In progress tab only offers the stages someone active can be in. */
function optionsOf(field: Field, tab: CandidateTab, options: ListOptions | undefined): Option[] {
  if (field === 'applied') return RANGES.map(({ value, label }) => ({ value, label }))
  if (!options) return []
  if (field === 'jobs') return options.jobs.map((job) => ({ value: job.id, label: job.title }))
  if (field === 'tags')
    return options.tags.map((tag) => ({ value: tag.id, label: tag.name, tag: tag.color }))
  if (field === 'stages')
    return options.stages
      .filter((stage) => tab === 'all' || stage.active)
      .map((stage) => ({ value: stage.name, label: stage.name, stage: stage.kind }))
  // Two sources can share a name (both "direct" and "careers_page" are the careers page).
  const byLabel = new Map<string, string[]>()
  for (const source of options.sources) {
    const label = sourceLabel(source)
    byLabel.set(label, [...(byLabel.get(label) ?? []), source])
  }
  return [...byLabel].map(([label, sources]) => ({ value: sources.join(' '), label }))
}

/** The field's choices that are on, as `optionsOf` names them. */
function pickedOf(field: Field, value: CandidateListFilters, options: Option[]): string[] {
  if (field === 'applied') return value.applied ? [value.applied] : []
  if (field !== 'sources') return value[field]
  return options
    .filter((option) => option.value.split(' ').some((source) => value.sources.includes(source)))
    .map((option) => option.value)
}

function withPicked(
  field: Field,
  value: CandidateListFilters,
  picked: string[],
): CandidateListFilters {
  if (field === 'applied')
    return { ...value, applied: RANGES.find((range) => range.value === picked[0])?.value ?? null }
  if (field === 'sources')
    return { ...value, sources: picked.flatMap((sources) => sources.split(' ')) }
  return { ...value, [field]: picked }
}

interface ValuesListProps {
  field: Field
  options: Option[]
  picked: string[]
  onChange: (picked: string[]) => void
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void
  /** Given when the list takes the menu's place: adds the Back header. */
  onBack?: () => void
  /** Off beside the menu: reaching the row with the pointer mustn't move focus; a click does. */
  autoFocusSearch?: boolean
}

/** One field's choices: ticks for Job, Stage, Source and Tag, one pick for Applied date. */
function ValuesList({
  field,
  options,
  picked,
  onChange,
  onKeyDown,
  onBack,
  autoFocusSearch = false,
}: ValuesListProps): ReactElement {
  const [query, setQuery] = useState('')
  const { label, width } = FIELDS[field]
  const searched = SEARCHED[field]
  const term = query.trim().toLowerCase()
  const shown = options.filter((option) => option.label.toLowerCase().includes(term))
  return (
    <FloatingInput
      width={onBack ? MENU_WIDTH : width}
      maxHeight={304}
      header={
        onBack ? (
          <FloatingHeader size="small" navigation="back" title={label} onNavigate={onBack} />
        ) : undefined
      }
      autoFocusSearch={autoFocusSearch}
      search={
        searched ? (
          <FloatingInputSearch
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${searched}`}
            aria-label={`Search ${searched}`}
          />
        ) : undefined
      }
      listProps={{ 'aria-label': label, 'aria-multiselectable': field !== 'applied' }}
      onKeyDown={onKeyDown}
    >
      <FloatingInputSection>
        {shown.map((option) =>
          field === 'applied' ? (
            <ListItemSelected
              key={option.value}
              withIcon={false}
              mainText={option.label}
              selected={picked.includes(option.value)}
              // Picking the one that's on takes it off.
              onClick={() => onChange(picked.includes(option.value) ? [] : [option.value])}
            />
          ) : (
            <ListItemMultiSelect
              key={option.value}
              {...(option.tag && {
                type: 'tag' as const,
                tagLabel: option.label,
                tagColor: TAG_UI_COLOR[option.tag],
                tagRemovable: false,
              })}
              withIcon={option.stage !== undefined}
              icon={option.stage ? <StageAvatar kind={option.stage} /> : undefined}
              mainText={option.label}
              selected={picked.includes(option.value)}
              onChange={(on) =>
                onChange(
                  on
                    ? [...picked, option.value]
                    : picked.filter((current) => current !== option.value),
                )
              }
            />
          ),
        )}
        {shown.length === 0 ? (
          <ListItemDefault
            withIcon={false}
            mainText={
              options.length > 0
                ? `No ${searched} found`
                : field === 'tags'
                  ? 'No tags yet'
                  : 'Nothing to pick yet'
            }
            disabled
          />
        ) : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

/** Which field's list is open, on which side, and the middle of the row that opened it. */
interface OpenField {
  field: Field
  side: 'left' | 'right' | 'over'
  rowMiddle: number
}

const LIST_PLACE = { left: 'absolute right-full', right: 'absolute left-full', over: '' } as const

interface FilterPanelProps extends FilterProps {
  anchor: AnchorRect
  trigger: RefObject<HTMLElement | null>
  onClose: () => void
}

/**
 * The Filter menu: the job's candidates filter (components/applications/filter-menu),
 * with each field's choices in a list beside it, or in its place on a phone.
 * Not in Figma, which draws no list of everyone who has applied.
 */
function FilterPanel({
  tab,
  value,
  options,
  onChange,
  anchor,
  trigger,
  onClose,
}: FilterPanelProps): ReactElement {
  const [open, setOpen] = useState<OpenField | null>(null)
  // Bumped by a click, Enter or → on a row, to move focus into its list, and by going back.
  const [focusList, setFocusList] = useState(0)
  const [focusMenu, setFocusMenu] = useState(0)
  const menuRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const trail = usePointerTrail()

  const cancelTimer = (): void => clearTimeout(timer.current)
  useEffect(() => cancelTimer, [])

  const fieldOf = (row: HTMLElement | null | undefined): Field | undefined =>
    FIELD_ORDER.find((field) => row?.id === `${FIELD_ROW}${field}`)

  function openList(field: Field, row: HTMLElement): void {
    cancelTimer()
    const panel = row.closest('[data-floating-panel]')?.getBoundingClientRect()
    if (!panel || open?.field === field) return
    const { width } = FIELDS[field]
    const rect = row.getBoundingClientRect()
    const side = sideListSide(panel, width)
    const room = side === 'right' ? window.innerWidth - panel.right : panel.left
    setOpen({
      field,
      side: room >= width ? side : 'over',
      rowMiddle: rect.top - panel.top + rect.height / 2,
    })
  }

  // Before it paints: the list's first row goes level with the row that opened
  // it, lifted if that would run off the foot of the window.
  useLayoutEffect(() => {
    const box = listRef.current
    if (!box || !open || open.side === 'over') return
    const first = box.querySelector('input') ?? box.querySelector('[role="option"]')
    const at = box.getBoundingClientRect()
    const rect = first?.getBoundingClientRect()
    const top = open.rowMiddle - (rect ? rect.top - at.top + rect.height / 2 : 0)
    box.style.top = `${top}px`
    const placed = box.getBoundingClientRect()
    const over = placed.bottom - (window.innerHeight - EDGE)
    const lift = Math.min(over, placed.top - EDGE)
    if (lift > 0) box.style.top = `${top - lift}px`
  }, [open])

  useEffect(() => {
    if (!focusList) return
    // The search where there is one, else the list, which takes the arrow keys.
    listRef.current?.querySelector<HTMLElement>('input:not([type="checkbox"])')?.focus()
    if (!listRef.current?.contains(document.activeElement))
      listRef.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus()
  }, [focusList])
  useEffect(() => {
    if (focusMenu) menuRef.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus()
  }, [focusMenu])

  function backToMenu(): void {
    cancelTimer()
    setOpen(null)
    setFocusMenu((count) => count + 1)
  }

  // Reaching a row opens its list, after a moment if the pointer is on its way
  // into the open one. A tap's click does the work instead.
  function followPointer(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === 'touch') return
    const { from, to } = trail(event)
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]')
    if (!row) return
    const field = fieldOf(row)
    cancelTimer()
    if (field === open?.field) return
    const go = (): void => (field ? openList(field, row) : setOpen(null))
    const list = listRef.current?.getBoundingClientRect()
    if (open && list && headingInto(from, to, list)) timer.current = setTimeout(go, FLYOUT_AIM_MS)
    else go()
  }

  // Runs before FloatingInput's own keys (↑ ↓ Home End Enter Space).
  function onMenuKeys(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key !== 'ArrowRight') return
    const row = event.currentTarget.querySelector<HTMLElement>('[role="option"][data-active]')
    const field = fieldOf(row)
    if (!row || !field) return
    event.preventDefault()
    openList(field, row)
    setFocusList((count) => count + 1)
  }

  function onListKeys(event: KeyboardEvent<HTMLDivElement>): void {
    // ← still moves through a typed search.
    const typed = event.target instanceof HTMLInputElement && event.target.value !== ''
    if (event.key !== 'ArrowLeft' || typed) return
    event.preventDefault()
    backToMenu()
  }

  const active = filterCount(value) > 0
  const fields = FIELD_ORDER.filter((field) => field !== 'stages' || hasStageFilter(tab))
  const listOptions = open ? optionsOf(open.field, tab, options) : []

  return (
    <Floating
      anchor={anchor}
      place={belowRight(anchor)}
      inside={[trigger]}
      returnFocus={() => trigger.current}
      onClose={onClose}
      entrance="fade"
    >
      <div ref={menuRef} hidden={open?.side === 'over'}>
        <FloatingInput
          width={MENU_WIDTH}
          header={<FloatingHeader title="Filter" navigation="close" onNavigate={onClose} />}
          listProps={{ 'aria-label': 'Filter by' }}
          onPointerMove={followPointer}
          onKeyDown={onMenuKeys}
        >
          <FloatingInputSection border={active}>
            {fields.map((field) => {
              const count = pickedOf(field, value, optionsOf(field, tab, options)).length
              return (
                <ListItemWithIcon
                  key={field}
                  id={`${FIELD_ROW}${field}`}
                  icon={<DashboardIcon name={FIELDS[field].icon} size={14} />}
                  mainText={FIELDS[field].label}
                  avatar={
                    count > 0 ? (
                      // The jobs filter's count (Figma 8440:567146).
                      <Avatar
                        size={14}
                        circular
                        colour="grey"
                        type="initials"
                        text={String(count)}
                        aria-label={`${count} chosen`}
                      />
                    ) : undefined
                  }
                  trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
                  state={open?.field === field ? 'hover' : undefined}
                  onClick={(event) => {
                    openList(field, event.currentTarget)
                    setFocusList((current) => current + 1)
                  }}
                />
              )
            })}
            {ONLY.map((toggle) => (
              <ListItemSelected
                key={toggle.key}
                icon={<DashboardIcon name={toggle.icon} size={14} />}
                mainText={toggle.label}
                selected={value.only.includes(toggle.key)}
                onClick={() => onChange({ ...value, only: toggled(value.only, toggle.key) })}
              />
            ))}
          </FloatingInputSection>
          {active ? (
            <FloatingInputSection>
              <ListItemDefault
                icon={<DashboardIcon name="x-mark-solid" size={14} />}
                mainText="Clear filters"
                onClick={() => {
                  setOpen(null)
                  onChange(NO_LIST_FILTERS)
                }}
              />
            </FloatingInputSection>
          ) : null}
        </FloatingInput>
      </div>
      {open ? (
        // Boxless: it only stops a pending switch once the pointer is in the list.
        <div ref={listRef} onPointerEnter={cancelTimer} className={LIST_PLACE[open.side]}>
          <ValuesList
            // A fresh list (and search) for each field.
            key={open.field}
            field={open.field}
            options={listOptions}
            picked={pickedOf(open.field, value, listOptions)}
            onChange={(picked) => onChange(withPicked(open.field, value, picked))}
            onKeyDown={onListKeys}
            onBack={open.side === 'over' ? backToMenu : undefined}
          />
        </div>
      ) : null}
    </Floating>
  )
}

/** The tab row's Filter, as on the jobs page. */
function CandidatesFilter(props: FilterProps): ReactElement {
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const trigger = useRef<HTMLElement>(null)
  const close = useCallback(() => setAnchor(null), [])
  return (
    <>
      <TextButton
        ref={trigger}
        size="sm"
        wrapped
        underline="never"
        iconLeft={<DashboardIcon name="funnel-outline" size={11} />}
        iconLeftSize={11}
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        onClick={(event) => {
          if (anchor) return close()
          setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
        }}
      >
        Filter
      </TextButton>
      {anchor ? <FilterPanel {...props} anchor={anchor} trigger={trigger} onClose={close} /> : null}
    </>
  )
}

/** The tab row's Sort: one pick, which closes the menu. */
function CandidatesSort({
  value,
  onChange,
}: {
  value: CandidateListSort
  onChange: (value: CandidateListSort) => void
}): ReactElement {
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const trigger = useRef<HTMLElement>(null)
  const close = useCallback(() => setAnchor(null), [])
  return (
    <>
      <TextButton
        ref={trigger}
        size="sm"
        wrapped
        underline="never"
        iconLeft={<DashboardIcon name="bars-arrow-up-solid" size={10} />}
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        onClick={(event) => {
          if (anchor) return close()
          setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
        }}
      >
        Sort
      </TextButton>
      {anchor ? (
        <Floating
          anchor={anchor}
          place={belowRight(anchor)}
          inside={[trigger]}
          returnFocus={() => trigger.current}
          onClose={close}
        >
          <FloatingInput
            width={MENU_WIDTH}
            header={<FloatingHeader title="Sort by" navigation="close" onNavigate={close} />}
            listProps={{ 'aria-label': 'Sort by' }}
          >
            <FloatingInputSection>
              {SORTS.map((sort) => (
                <ListItemSelected
                  key={sort.value}
                  icon={<DashboardIcon name={sort.icon} size={14} />}
                  mainText={sort.label}
                  selected={value === sort.value}
                  onClick={() => {
                    onChange(sort.value)
                    close()
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

/** "Product Designer", or "Product Designer and 1 other", as the jobs chips read. */
function pickedLabel(field: Field, picked: string[], options: Option[]): string {
  const first = options.find((option) => picked.includes(option.value))?.label
  const others = picked.length - 1
  // A stage is its own name. Anything else no longer on offer is only counted.
  const named = first ?? (field === 'stages' ? picked[0] : undefined)
  if (!named) return `${picked.length} chosen`
  return others > 0 ? `${named} and ${others} ${others === 1 ? 'other' : 'others'}` : named
}

/**
 * The filters in use, as chips under the search: the jobs page's chip row
 * (Figma 8440:567155). A chip's value opens its list; its × takes it off.
 */
function CandidatesFilterChips({
  tab,
  value,
  options,
  onChange,
}: FilterProps): ReactElement | null {
  const [open, setOpen] = useState<{ field: Field; anchor: AnchorRect } | null>(null)
  const close = useCallback(() => setOpen(null), [])
  if (filterCount(value) === 0) return null

  const listOptions = open ? optionsOf(open.field, tab, options) : []
  return (
    <div className="flex items-start gap-[12px]">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-[8px]">
        {FIELD_ORDER.map((field) => {
          const { label, icon } = FIELDS[field]
          const choices = optionsOf(field, tab, options)
          // While the options load, what the address asked for still counts.
          const picked =
            field === 'sources' && !options ? value.sources : pickedOf(field, value, choices)
          if (picked.length === 0) return null
          return (
            <FilteringItem
              key={field}
              aria-label={`${label} filter`}
              removeLabel={`Remove ${label} filter`}
              onRemove={() => onChange(withPicked(field, value, []))}
            >
              <FilterSelection
                kind="icon"
                hoverable={false}
                // On a phone the names shorten, not "Job is".
                className="shrink-0"
                visual={<DashboardIcon name={icon} size={14} />}
              >
                {/* "Applied is Last 7 days": shorter, so it fits a phone. */}
                {field === 'applied' ? 'Applied' : label}
              </FilterSelection>
              <FilterLogic hoverable={false} className="shrink-0">
                is
              </FilterLogic>
              <FilterSelection
                aria-haspopup="listbox"
                open={open?.field === field}
                onClick={(event) =>
                  setOpen({ field, anchor: toAnchor(event.currentTarget.getBoundingClientRect()) })
                }
              >
                {pickedLabel(field, picked, choices)}
              </FilterSelection>
            </FilteringItem>
          )
        })}
        {ONLY.filter(({ key }) => value.only.includes(key)).map((toggle) => (
          <FilteringItem
            key={toggle.key}
            aria-label={`${toggle.label} filter`}
            removeLabel={`Remove ${toggle.label} filter`}
            onRemove={() => onChange({ ...value, only: toggled(value.only, toggle.key) })}
          >
            <FilterSelection
              kind="icon"
              hoverable={false}
              visual={<DashboardIcon name={toggle.icon} size={14} />}
            >
              {toggle.label}
            </FilterSelection>
          </FilteringItem>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange(NO_LIST_FILTERS)}
        className="flex h-[22px] shrink-0 items-center rounded-sm-6 px-[6px] text-body-xs leading-19_2 text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
      >
        Clear all
      </button>
      {open ? (
        <Floating
          anchor={open.anchor}
          // Under the chip's segment, where Figma hangs its menu (FILTER_MENU).
          place={(size) => ({
            top: open.anchor.bottom + FILTER_MENU.top - FILTER_SEGMENT.height,
            left: clampLeft(open.anchor.left, size.width),
          })}
          onClose={close}
          focusFirstItem={!SEARCHED[open.field]}
        >
          <ValuesList
            autoFocusSearch
            field={open.field}
            options={listOptions}
            picked={pickedOf(open.field, value, listOptions)}
            onChange={(picked) => {
              onChange(withPicked(open.field, value, picked))
              // One pick is the whole answer; and with nothing ticked the chip goes, its list with it.
              if (open.field === 'applied' || picked.length === 0) close()
            }}
          />
        </Floating>
      ) : null}
    </div>
  )
}

export { CandidatesFilter, CandidatesFilterChips, CandidatesSort }
