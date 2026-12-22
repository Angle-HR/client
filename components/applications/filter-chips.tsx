'use client'

import { useCallback, useRef, useState, type MouseEvent, type ReactElement } from 'react'

import { FilterPanel, TOGGLES, TagsList } from '@/components/applications/filter-menu'
import { DirectionRows, SORT_FIELDS } from '@/components/applications/sort-menu'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor } from '@/components/jobs/floating'
import {
  FilterLogic,
  FilterSelection,
  FilteringItem,
  SortItem,
  SortSelection,
} from '@/components/ui/filter'
import { FILTER_MENU, FILTER_SEGMENT } from '@/components/ui/filter/filter.figma'
import { FloatingInput } from '@/components/ui/floating-input'
import { NO_FILTERS, activeFilters } from '@/lib/applications/filters'
import { DEFAULT_SORT, sortsOnPage } from '@/lib/applications/sort'

import type { AnchorRect } from '@/components/jobs/floating'
import type { CandidateFilters } from '@/lib/applications/filters'
import type { Tag } from '@/lib/applications/pipeline'
import type { CandidateSort } from '@/lib/applications/sort'

interface FilterChipsProps {
  tags: ReadonlyArray<Tag>
  filters: CandidateFilters
  onFiltersChange: (value: CandidateFilters) => void
  sort: CandidateSort
  onSortChange: (sort: CandidateSort) => void
}

type Popover = { type: 'menu' | 'tags' | 'direction'; anchor: AnchorRect }

/** The row's own buttons, as the jobs page's Add filter and Clear. */
const ROW_BUTTON =
  'flex h-[22px] shrink-0 items-center gap-[2px] rounded-sm-6 px-[6px] text-body-xs leading-19_2 text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary'

/** Under a chip's segment, left edges level, where Figma's segments hang their menu (FILTER_MENU). */
const belowSegment = (anchor: AnchorRect) => (size: { width: number }) => ({
  top: anchor.bottom + FILTER_MENU.top - FILTER_SEGMENT.height,
  left: clampLeft(anchor.left, size.width),
})

/** "Referral", or "Referral and 1 other", as the jobs chips read. */
function tagsLabel(tags: ReadonlyArray<Tag>, picked: ReadonlyArray<string>): string {
  const names = tags.filter((tag) => picked.includes(tag.id)).map((tag) => tag.name)
  const others = picked.length - 1
  const first = names[0] ?? `${picked.length} tag${picked.length === 1 ? '' : 's'}`
  if (others === 0 || names.length === 0) return first
  return `${first} and ${others} ${others === 1 ? 'other' : 'others'}`
}

/**
 * The filters and sort in use, as chips under the search: the jobs page's
 * chip row (Figma 8440:567155) with this page's fields (the user's call, 22
 * Dec). Nothing shows until a filter is on or the order isn't newest first.
 * Tag has values to change; the others are on or off, so their chip is a
 * label and the x.
 */
function FilterChips({
  tags,
  filters,
  onFiltersChange,
  sort,
  onSortChange,
}: FilterChipsProps): ReactElement | null {
  const [popover, setPopover] = useState<Popover | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setPopover(null), [])
  const open =
    (type: Popover['type']) =>
    (event: MouseEvent<HTMLElement>): void =>
      setPopover({ type, anchor: toAnchor(event.currentTarget.getBoundingClientRect()) })

  const filtered = activeFilters(filters) > 0
  const sorted = sortsOnPage(sort)
  const sortField = SORT_FIELDS.find((row) => row.field === sort.field)

  return (
    <>
      {filtered || sorted ? (
        <div className="flex items-start gap-[12px]">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-[8px]">
            {sorted ? (
              <>
                <SortItem aria-label="Sort" onRemove={() => onSortChange(DEFAULT_SORT)}>
                  <SortSelection
                    order={sort.direction === 'asc' ? 'ascending' : 'descending'}
                    aria-haspopup="listbox"
                    open={popover?.type === 'direction'}
                    onClick={open('direction')}
                  >
                    {sortField?.label}
                  </SortSelection>
                </SortItem>
                {filtered ? (
                  <span
                    aria-hidden="true"
                    className="h-[12px] w-[1.5px] shrink-0 bg-border-light"
                  />
                ) : null}
              </>
            ) : null}

            {filters.tags.length > 0 ? (
              <FilteringItem
                aria-label="Tag filter"
                removeLabel="Remove Tag filter"
                onRemove={() => onFiltersChange({ ...filters, tags: [] })}
              >
                <FilterSelection
                  kind="icon"
                  hoverable={false}
                  // On a phone the tag names shorten, not "Tag is".
                  className="shrink-0"
                  visual={<DashboardIcon name="tag-solid" size={14} />}
                >
                  Tag
                </FilterSelection>
                <FilterLogic hoverable={false} className="shrink-0">
                  is
                </FilterLogic>
                <FilterSelection
                  aria-haspopup="listbox"
                  open={popover?.type === 'tags'}
                  onClick={open('tags')}
                >
                  {tagsLabel(tags, filters.tags)}
                </FilterSelection>
              </FilteringItem>
            ) : null}
            {TOGGLES.filter((toggle) => filters[toggle.key]).map((toggle) => (
              <FilteringItem
                key={toggle.key}
                aria-label={`${toggle.label} filter`}
                removeLabel={`Remove ${toggle.label} filter`}
                onRemove={() => onFiltersChange({ ...filters, [toggle.key]: false })}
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

            <button
              ref={addButton}
              type="button"
              aria-haspopup="listbox"
              aria-expanded={popover?.type === 'menu'}
              onClick={(event) => (popover?.type === 'menu' ? close() : open('menu')(event))}
              className={ROW_BUTTON}
            >
              <DashboardIcon name="plus-outline" size={10} />
              Add filter
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onFiltersChange(NO_FILTERS)
              onSortChange(DEFAULT_SORT)
            }}
            className={ROW_BUTTON}
          >
            Clear
          </button>
        </div>
      ) : null}

      {popover?.type === 'menu' ? (
        <FilterPanel
          tags={tags}
          value={filters}
          onChange={onFiltersChange}
          anchor={popover.anchor}
          align="left"
          trigger={addButton}
          onClose={close}
        />
      ) : null}
      {popover?.type === 'tags' ? (
        <Floating
          anchor={popover.anchor}
          place={belowSegment(popover.anchor)}
          onClose={close}
          focusFirstItem={false}
        >
          <TagsList
            autoFocusSearch
            tags={tags}
            picked={filters.tags}
            onChange={(picked) => {
              onFiltersChange({ ...filters, tags: picked })
              // Unticking the last one takes the chip away, and its list with it.
              if (picked.length === 0) close()
            }}
          />
        </Floating>
      ) : null}
      {popover?.type === 'direction' ? (
        <Floating anchor={popover.anchor} place={belowSegment(popover.anchor)} onClose={close}>
          <FloatingInput width={FILTER_MENU.width} listProps={{ 'aria-label': 'Sort direction' }}>
            <DirectionRows
              sort={sort}
              onChange={(next) => {
                onSortChange(next)
                close()
              }}
            />
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

export { FilterChips }
export type { FilterChipsProps }
