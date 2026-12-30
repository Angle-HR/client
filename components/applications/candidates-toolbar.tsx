'use client'

import { type ReactElement, type ReactNode, type Ref } from 'react'

import { FilterChips } from '@/components/applications/filter-chips'
import { FilterMenu } from '@/components/applications/filter-menu'
import { SortMenu } from '@/components/applications/sort-menu'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { IconButton, Tabs, TextButton, TextInput } from '@/components/ui'

import type { CandidateFilters } from '@/lib/applications/filters'
import type { Tag } from '@/lib/applications/pipeline'
import type { CandidateSort } from '@/lib/applications/sort'
import type { StageTab, StageTabItem } from '@/lib/applications/stages'

interface CandidatesToolbarProps {
  tab: StageTab
  onTabChange: (tab: StageTab) => void
  tabs: StageTabItem[]
  /** Opens the add-a-stage form; omitted when the person cannot manage stages. */
  onAddStage?: () => void
  tags: ReadonlyArray<Tag>
  filters: CandidateFilters
  onFiltersChange: (value: CandidateFilters) => void
  search: string
  onSearchChange: (value: string) => void
  sort: CandidateSort
  onSortChange: (sort: CandidateSort) => void
  view: CandidatesView
  onViewChange: (view: CandidatesView) => void
  /** The grid's bulk bar while cards are picked, beside the search box. */
  selection?: ReactNode
  /** The pinned block, for anything that pins under it (the grid's column titles). */
  ref?: Ref<HTMLDivElement>
}

/** The table, or one column per stage. */
type CandidatesView = 'list' | 'grid'

/**
 * The stage tabs with their counts, the add-stage button, Filter and Sort,
 * then the search box. Figma Candidate-table-title (12542:399454): the
 * bar spans the whole card under the job header, 12px each side, the tabs
 * 8px further in, "+" straight after the last tab, Filter and Sort 2px in
 * from the right. The search sits 12px under the bar's line.
 */
function CandidatesToolbar({
  tab,
  onTabChange,
  tabs,
  onAddStage,
  tags,
  filters,
  onFiltersChange,
  search,
  onSearchChange,
  sort,
  onSortChange,
  view,
  onViewChange,
  selection,
  ref,
}: CandidatesToolbarProps): ReactElement {
  // Not in Figma (the user's call, 19 Dec): once scrolled up to the top bar,
  // the stage bar and the search stay there, on the card's own background,
  // and the page scrolls under them. The block must be a direct child of the
  // page's scroll area: a sticky element only sticks inside its own parent.
  // It ends with the 20px under the search, so the page looks the same at
  // rest, and pinned rows pass under white space, not against the search box.
  return (
    <div ref={ref} className="sticky top-0 z-10 flex flex-col bg-bg-secondary pb-[20px]">
      <Tabs
        tabs={tabs}
        value={tab}
        onValueChange={onTabChange}
        aria-label="Candidate stage"
        // Figma's bar is the 37px row alone (no 4px above it, unlike Tab/Tab),
        // and its 0.5px hairline belongs to the frame around it, so the line
        // runs under the row: the selected tab's underline sits on top of it
        // instead of covering it. Hence 37.5px with the row at the top.
        // Outer 12px + the Tabs' own 7px start and 10px end = 20px before the
        // first tab and 14px after Sort, as in Figma.
        className="h-[37.5px]! items-start! pr-[4px] pl-[13px]"
        // Figma: the tabs touch, no gap between them.
        tabGap={0}
        // Not until the stages are in: alone it sat where the first tab goes,
        // then jumped 440px right under the pointer (fix-layout-shift, 29 Dec).
        afterTabs={
          onAddStage && tabs.length > 0 ? (
            // Figma: IconButton, Tetiary, 24px, plus 14px.
            <IconButton
              variant="tertiary"
              size="sm"
              icon={<DashboardIcon name="plus-solid" size={14} />}
              aria-label="Add new stage"
              onClick={onAddStage}
            />
          ) : null
        }
        trailing={
          <div className="flex items-center gap-[2px]">
            <FilterMenu tags={tags} value={filters} onChange={onFiltersChange} />
            <SortMenu sort={sort} onChange={onSortChange} />
            {/* Not in Figma's Candidate-table-title (the user's call, 19 Dec): the
                jobs bar's view switch. The label names the view you would switch to. */}
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={
                <DashboardIcon
                  name={view === 'list' ? 'view-columns-outline' : 'list-bullet-outline'}
                  size={11}
                />
              }
              iconLeftSize={11}
              className="max-sm:gap-0"
              onClick={() => onViewChange(view === 'list' ? 'grid' : 'list')}
            >
              {/* Icon only on phones, like Filter and Sort. */}
              <span className="max-sm:sr-only">{view === 'list' ? 'Grid view' : 'List view'}</span>
            </TextButton>
          </div>
        }
      />
      {/* Figma: the 240px search starts 20px in, so its icon sits just left of
          the title's line, as the tabs' boxes do. */}
      <div className="flex items-center">
        <div className="w-[260px] shrink-0 pt-[12px] pl-[20px]">
          <TextInput
            placeholder="Search"
            showPrefixIcon
            prefixIcon={<DashboardIcon name="magnifying-glass-outline" size={14} />}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </div>
        {selection ? (
          // Scrolls sideways where the actions don't fit beside the search.
          <div className="min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain pt-[12px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {selection}
          </div>
        ) : null}
      </div>
      {/* 16px under the search, as on the jobs page, starting level with it. */}
      <div className="px-[20px] pt-[16px] empty:hidden">
        <FilterChips
          tags={tags}
          filters={filters}
          onFiltersChange={onFiltersChange}
          sort={sort}
          onSortChange={onSortChange}
        />
      </div>
    </div>
  )
}

export { CandidatesToolbar }
export type { CandidatesToolbarProps, CandidatesView }
