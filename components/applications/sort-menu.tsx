'use client'

import { useCallback, useRef, useState, type ReactElement } from 'react'

import { belowRight } from '@/components/applications/filter-menu'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, toAnchor } from '@/components/jobs/floating'
import { ListItemSelected, TextButton } from '@/components/ui'
import { FloatingHeader, FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { FIRST_DIRECTION } from '@/lib/applications/sort'

import type { AnchorRect } from '@/components/jobs/floating'
import type { CandidateSort } from '@/lib/applications/sort'

interface SortMenuProps {
  sort: CandidateSort
  onChange: (sort: CandidateSort) => void
  className?: string
}

const FIELDS = [
  { field: 'date', label: 'Date applied', icon: 'calendar-solid' },
  { field: 'experience', label: 'Years of experience', icon: 'briefcase-solid' },
  { field: 'stage', label: 'Stage', icon: 'queue-list-solid' },
] as const

const DIRECTIONS = [
  { direction: 'asc', label: 'Ascending Order', icon: 'bars-arrow-up-solid' },
  { direction: 'desc', label: 'Descending Order', icon: 'bars-arrow-down-solid' },
] as const

/** Ascending and Descending, for the menu and for the sort chip's own list. */
function DirectionRows({ sort, onChange }: Pick<SortMenuProps, 'sort' | 'onChange'>): ReactElement {
  return (
    <FloatingInputSection>
      {DIRECTIONS.map((row) => (
        <ListItemSelected
          key={row.label}
          icon={<DashboardIcon name={row.icon} size={14} />}
          mainText={row.label}
          selected={sort.direction === row.direction}
          onClick={() => onChange({ ...sort, direction: row.direction })}
        />
      ))}
    </FloatingInputSection>
  )
}

/**
 * The toolbar's Sort. The trigger is Figma's Text button, Wrapped, never
 * underlined (Candidate-table-title 9596:450307). Figma has no sort menu for
 * candidates, so this is the jobs page's "Sort by" menu (8440:566101) with
 * the table's own columns: date applied, years of experience and stage (the
 * user's call, 22 Dec). Picking keeps it open, to turn the order round.
 */
function SortMenu({ sort, onChange, className = '' }: SortMenuProps): ReactElement {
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
        // Figma 9596:450307 (updated 19 Dec): the 11px bars-arrow-up, as Filter's funnel.
        iconLeft={<DashboardIcon name="bars-arrow-up-solid" size={11} />}
        iconLeftSize={11}
        // With only the icon showing (phones), no gap after it.
        className={`max-sm:gap-0 ${className}`}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(event) => {
          const rect = toAnchor(event.currentTarget.getBoundingClientRect())
          setAnchor((current) => (current ? null : rect))
        }}
      >
        {/* Not in Figma: icon only on phones, the word kept for screen readers. */}
        <span className="max-sm:sr-only">Sort</span>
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
            width={220}
            header={<FloatingHeader title="Sort by" navigation="close" onNavigate={close} />}
            listProps={{ 'aria-label': 'Sort by' }}
          >
            <FloatingInputSection border>
              {FIELDS.map((row) => (
                <ListItemSelected
                  key={row.field}
                  icon={<DashboardIcon name={row.icon} size={14} />}
                  mainText={row.label}
                  selected={sort.field === row.field}
                  onClick={() => {
                    if (sort.field !== row.field)
                      onChange({ field: row.field, direction: FIRST_DIRECTION[row.field] })
                  }}
                />
              ))}
            </FloatingInputSection>
            <DirectionRows sort={sort} onChange={onChange} />
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

export { DirectionRows, FIELDS as SORT_FIELDS, SortMenu }
export type { SortMenuProps }
