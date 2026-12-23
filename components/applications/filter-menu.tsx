'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type RefObject,
} from 'react'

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
import {
  FloatingHeader,
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import {
  FLOATING_PANEL,
  FLOATING_SEARCH_LAYOUT,
} from '@/components/ui/floating-input/floating-input.figma'
import { NO_FILTERS, activeFilters, toggleFilter } from '@/lib/applications/filters'

import type { AnchorRect } from '@/components/jobs/floating'
import type { CandidateFilters } from '@/lib/applications/filters'
import type { Tag } from '@/lib/applications/pipeline'

interface FilterMenuProps {
  tags: ReadonlyArray<Tag>
  value: CandidateFilters
  onChange: (value: CandidateFilters) => void
  className?: string
}

/** The jobs filter's fly-out width (Figma 8440:566839). */
const TAGS_WIDTH = 178
const MENU_WIDTH = 220
const TAG_ROW = 'candidate-filter-tag'

/** The middle of the tag list's search, from the list's top, so it opens level with its row. */
const FIRST_ROW_MIDDLE = FLOATING_PANEL.padding.top + FLOATING_SEARCH_LAYOUT.inPanelHeight / 2

/** Where the tags open: beside the menu, or in its place (`over`) where neither side has room. */
interface TagList {
  side: 'left' | 'right' | 'over'
  top: number
}

const TAGS_PLACE = { left: 'absolute right-full', right: 'absolute left-full', over: '' } as const

/** The filters that are only on or off: a tick at the end of the row, as in Sort by. */
const TOGGLES = [
  { key: 'followed', label: 'Following', icon: 'user-check-solid' },
  { key: 'starred', label: 'Starred', icon: 'star-solid' },
  { key: 'unopened', label: 'New applicants', icon: 'circle-empty-solid' },
  { key: 'reviewed', label: 'Reviewed', icon: 'eye-solid' },
  { key: 'notReviewed', label: 'Not reviewed', icon: 'eye-slash-solid' },
  { key: 'withLinks', label: 'With links', icon: 'link-solid' },
] as const

/**
 * Under the trigger with the right edges level, 3px down, where the jobs
 * page's design (8440:566101) hangs its Filter and Sort menus. Kept inside the
 * window.
 */
function belowRight(anchor: AnchorRect) {
  return (size: { width: number }) => ({
    top: anchor.bottom + 3,
    left: Math.max(8, Math.min(anchor.right - size.width, window.innerWidth - size.width - 8)),
  })
}

/** Under the trigger with the left edges level: the chip row's "Add filter", as on the jobs page. */
function belowLeft(anchor: AnchorRect) {
  return (size: { width: number }) => ({
    top: anchor.bottom + 2,
    left: clampLeft(anchor.left, size.width),
  })
}

/**
 * The tick-list of tags beside the menu: the jobs filter's fly-out (Figma
 * 8440:566839), with the tags in their colours.
 */
function TagsList({
  tags,
  picked,
  onChange,
  onKeyDown,
  onBack,
  autoFocusSearch = false,
}: {
  tags: ReadonlyArray<Tag>
  picked: ReadonlyArray<string>
  onChange: (picked: string[]) => void
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void
  /** Given when the list takes the menu's place: adds the Back header. */
  onBack?: () => void
  /** Off beside the menu: reaching the row with the pointer mustn't move focus; a click does. */
  autoFocusSearch?: boolean
}): ReactElement {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const shown = tags.filter((tag) => tag.name.toLowerCase().includes(term))
  return (
    <FloatingInput
      width={onBack ? MENU_WIDTH : TAGS_WIDTH}
      maxHeight={304}
      header={
        onBack ? (
          <FloatingHeader size="small" navigation="back" title="Tag" onNavigate={onBack} />
        ) : undefined
      }
      autoFocusSearch={autoFocusSearch}
      search={
        <FloatingInputSearch
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search…"
          aria-label="Search tags"
        />
      }
      listProps={{ 'aria-label': 'Tag', 'aria-multiselectable': true }}
      onKeyDown={onKeyDown}
    >
      <FloatingInputSection>
        {shown.map((tag) => (
          <ListItemMultiSelect
            key={tag.id}
            type="tag"
            tagLabel={tag.name}
            tagColor={TAG_UI_COLOR[tag.color]}
            tagRemovable={false}
            selected={picked.includes(tag.id)}
            onChange={(on) =>
              onChange(on ? [...picked, tag.id] : picked.filter((id) => id !== tag.id))
            }
          />
        ))}
        {shown.length === 0 ? (
          <ListItemDefault
            withIcon={false}
            mainText={tags.length === 0 ? 'No tags yet' : 'No matches'}
            disabled
          />
        ) : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

interface FilterPanelProps {
  tags: ReadonlyArray<Tag>
  value: CandidateFilters
  onChange: (value: CandidateFilters) => void
  anchor: AnchorRect
  /** The button's edge the menu lines up with. */
  align: 'left' | 'right'
  /** The button that opened it: a press on it toggles, and focus goes back to it. */
  trigger: RefObject<HTMLElement | null>
  onClose: () => void
}

/**
 * The Filter menu. Not in Figma, which has no filter for candidates: the
 * jobs page's Filter menu (8440:566828) with this page's fields (the user's
 * call, 22 Dec). Tag opens its list beside the menu, as the jobs fields do;
 * the rest are on or off, so a click ticks them. It is pinned to the window
 * (`Floating`), because the tab bar clips anything that hangs out.
 */
function FilterPanel({
  tags,
  value,
  onChange,
  anchor,
  align,
  trigger,
  onClose,
}: FilterPanelProps): ReactElement {
  const [tagList, setTagList] = useState<TagList | null>(null)
  // Bumped by a click, Enter or → on Tag, to move focus into its list.
  const [focusTags, setFocusTags] = useState(0)
  const [focusMenu, setFocusMenu] = useState(0)
  const menuRef = useRef<HTMLDivElement>(null)
  const tagsRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const trail = usePointerTrail()
  const active = activeFilters(value)

  const cancelTimer = (): void => clearTimeout(timer.current)
  useEffect(() => cancelTimer, [])

  function openTags(row: HTMLElement): void {
    cancelTimer()
    const panel = row.closest('[data-floating-panel]')?.getBoundingClientRect()
    if (!panel) return
    const rect = row.getBoundingClientRect()
    // In front unless the window has no room there, as the other side lists
    // (22 Dec). On a phone neither side has, so the list takes the menu's
    // place with a Back header, as Figma's longer lists do (8440:566853).
    const side = sideListSide(panel, TAGS_WIDTH)
    const room = side === 'right' ? window.innerWidth - panel.right : panel.left
    setTagList(
      (current) =>
        current ?? {
          side: room >= TAGS_WIDTH ? side : 'over',
          top: rect.top - panel.top + rect.height / 2 - FIRST_ROW_MIDDLE,
        },
    )
  }

  useEffect(() => {
    if (focusTags) tagsRef.current?.querySelector<HTMLElement>('input')?.focus()
  }, [focusTags])
  useEffect(() => {
    if (focusMenu) menuRef.current?.querySelector<HTMLElement>('[role="listbox"]')?.focus()
  }, [focusMenu])

  /** Closes the tags and puts focus back on the menu. */
  function backToMenu(): void {
    cancelTimer()
    setTagList(null)
    setFocusMenu((count) => count + 1)
  }

  // Reaching Tag opens its list; another row closes it, after a moment if the
  // pointer is on its way into the list. A tap's click does the work instead.
  function followPointer(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === 'touch') return
    const { from, to } = trail(event)
    const row = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]')
    if (!row) return
    cancelTimer()
    if (row.id === TAG_ROW) return openTags(row)
    if (!tagList) return
    const list = tagsRef.current?.getBoundingClientRect()
    if (list && headingInto(from, to, list))
      timer.current = setTimeout(() => setTagList(null), FLYOUT_AIM_MS)
    else setTagList(null)
  }

  // Runs before FloatingInput's own keys (↑ ↓ Home End Enter Space).
  function onMenuKeys(event: KeyboardEvent<HTMLDivElement>): void {
    const row = event.currentTarget.querySelector<HTMLElement>('[role="option"][data-active]')
    if (event.key !== 'ArrowRight' || row?.id !== TAG_ROW) return
    event.preventDefault()
    openTags(row)
    setFocusTags((count) => count + 1)
  }

  function onTagKeys(event: KeyboardEvent<HTMLDivElement>): void {
    // ← still moves through a typed search.
    const typed = event.target instanceof HTMLInputElement && event.target.value !== ''
    if (event.key !== 'ArrowLeft' || typed) return
    event.preventDefault()
    backToMenu()
  }

  return (
    <Floating
      anchor={anchor}
      place={align === 'right' ? belowRight(anchor) : belowLeft(anchor)}
      inside={[trigger]}
      returnFocus={() => trigger.current}
      onClose={onClose}
      entrance="fade"
    >
      <div ref={menuRef} hidden={tagList?.side === 'over'}>
        <FloatingInput
          width={MENU_WIDTH}
          header={<FloatingHeader title="Filter" navigation="close" onNavigate={onClose} />}
          listProps={{ 'aria-label': 'Filter by', 'aria-multiselectable': true }}
          onPointerMove={followPointer}
          onKeyDown={onMenuKeys}
        >
          <FloatingInputSection border={active > 0}>
            <ListItemWithIcon
              id={TAG_ROW}
              icon={<DashboardIcon name="tag-solid" size={14} />}
              mainText="Tag"
              avatar={
                value.tags.length > 0 ? (
                  // The jobs filter's count (Figma 8440:567146).
                  <Avatar
                    size={14}
                    circular
                    colour="grey"
                    type="initials"
                    text={String(value.tags.length)}
                    aria-label={`${value.tags.length} chosen`}
                  />
                ) : undefined
              }
              trailingIcon={<DashboardIcon name="chevron-right-solid" size={14} />}
              state={tagList ? 'hover' : undefined}
              onClick={(event) => {
                openTags(event.currentTarget)
                setFocusTags((count) => count + 1)
              }}
            />
            {TOGGLES.map((toggle) => (
              <ListItemSelected
                key={toggle.key}
                icon={<DashboardIcon name={toggle.icon} size={14} />}
                mainText={toggle.label}
                selected={value[toggle.key]}
                onClick={() => onChange(toggleFilter(value, toggle.key))}
              />
            ))}
          </FloatingInputSection>
          {active > 0 ? (
            <FloatingInputSection>
              <ListItemDefault
                icon={<DashboardIcon name="x-mark-solid" size={14} />}
                mainText="Clear filters"
                onClick={() => onChange(NO_FILTERS)}
              />
            </FloatingInputSection>
          ) : null}
        </FloatingInput>
      </div>
      {tagList ? (
        // Boxless: it only stops a pending close once the pointer is in the list.
        <div
          ref={tagsRef}
          onPointerEnter={cancelTimer}
          className={TAGS_PLACE[tagList.side]}
          style={tagList.side === 'over' ? undefined : { top: tagList.top }}
        >
          <TagsList
            tags={tags}
            picked={value.tags}
            onChange={(picked) => onChange({ ...value, tags: picked })}
            onKeyDown={onTagKeys}
            onBack={tagList.side === 'over' ? backToMenu : undefined}
          />
        </div>
      ) : null}
    </Floating>
  )
}

/**
 * The toolbar's Filter. The trigger is Figma's Text button, Wrapped, never
 * underlined (Candidate-table-title 9596:450306).
 */
function FilterMenu({ tags, value, onChange, className = '' }: FilterMenuProps): ReactElement {
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const trigger = useRef<HTMLElement>(null)
  const active = activeFilters(value)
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
        // With only the icon showing (phones, no filters set), no gap after it.
        className={`${active === 0 ? 'max-sm:gap-0' : ''} ${className}`}
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        onClick={(event) => {
          if (anchor) return close()
          setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
        }}
      >
        {/* Not in Figma: on phones only the icon and the count show; the
            word stays for screen readers. */}
        <span className="max-sm:sr-only">Filter{active > 0 ? ' · ' : ''}</span>
        {active > 0 ? active : null}
      </TextButton>
      {anchor ? (
        <FilterPanel
          tags={tags}
          value={value}
          onChange={onChange}
          anchor={anchor}
          align="right"
          trigger={trigger}
          onClose={close}
        />
      ) : null}
    </>
  )
}

export { FilterMenu, FilterPanel, TOGGLES, TagsList, belowLeft, belowRight }
export type { FilterMenuProps, FilterPanelProps }
