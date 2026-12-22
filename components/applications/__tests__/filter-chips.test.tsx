import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { NO_FILTERS, type CandidateFilters } from '@/lib/applications/filters'
import { DEFAULT_SORT, type CandidateSort } from '@/lib/applications/sort'

import { FilterChips } from '../filter-chips'

import type { Tag } from '@/lib/applications/pipeline'

afterEach(cleanup)

const TAGS: Tag[] = [
  { id: 't1', name: 'Referral', color: 'green' },
  { id: 't2', name: 'Senior', color: 'blue' },
]

function Page({
  filters: first = NO_FILTERS,
  sort: order = DEFAULT_SORT,
}: {
  filters?: CandidateFilters
  sort?: CandidateSort
}): ReactElement {
  const [filters, setFilters] = useState(first)
  const [sort, setSort] = useState(order)
  return (
    <FilterChips
      tags={TAGS}
      filters={filters}
      onFiltersChange={setFilters}
      sort={sort}
      onSortChange={setSort}
    />
  )
}
const chip = (name: string): HTMLElement | null => screen.queryByRole('group', { name })

describe('candidate filter chips', () => {
  it('shows nothing until a filter or another order is on', () => {
    const { container } = render(<Page />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows a chip per filter, and the x takes that one off', () => {
    render(<Page filters={{ ...NO_FILTERS, tags: ['t1', 't2'], starred: true }} />)
    expect(chip('Tag filter')).toHaveTextContent('TagisReferral and 1 other')
    expect(chip('Starred filter')).toHaveTextContent('Starred')
    fireEvent.click(screen.getByRole('button', { name: 'Remove Starred filter' }))
    expect(chip('Starred filter')).toBeNull()
    expect(chip('Tag filter')).not.toBeNull()
  })

  it('changes the tags from the chip, and unticking the last one removes it', () => {
    render(<Page filters={{ ...NO_FILTERS, tags: ['t1'], followed: true }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Referral' }))
    const list = within(screen.getByRole('listbox', { name: 'Tag' }))
    fireEvent.click(list.getByText('Senior'))
    expect(chip('Tag filter')).toHaveTextContent('Referral and 1 other')
    fireEvent.click(list.getByText('Senior'))
    fireEvent.click(list.getByText('Referral'))
    expect(chip('Tag filter')).toBeNull()
    expect(screen.queryByRole('listbox', { name: 'Tag' })).toBeNull()
  })

  it('adds another filter from "Add filter"', () => {
    render(<Page filters={{ ...NO_FILTERS, followed: true }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add filter' }))
    const menu = within(screen.getByRole('listbox', { name: 'Filter by' }))
    fireEvent.click(menu.getByRole('option', { name: 'New applicants' }))
    expect(chip('New applicants filter')).not.toBeNull()
    // Clearing them all takes the row away; the menu that did it stays.
    fireEvent.click(menu.getByRole('option', { name: 'Clear filters' }))
    expect(screen.queryByRole('button', { name: 'Add filter' })).toBeNull()
    expect(screen.getByRole('listbox', { name: 'Filter by' })).toBeInTheDocument()
  })

  it('shows the order as a chip, turns it round, and the x goes back to newest first', () => {
    render(<Page sort={{ field: 'experience', direction: 'desc' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Years of experience' }))
    const list = within(screen.getByRole('listbox', { name: 'Sort direction' }))
    expect(list.getByRole('option', { name: 'Descending Order' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    fireEvent.click(list.getByRole('option', { name: 'Ascending Order' }))
    expect(screen.queryByRole('listbox', { name: 'Sort direction' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Remove sort' }))
    expect(chip('Sort')).toBeNull()
  })

  it('Clear drops the filters and the order', () => {
    const { container } = render(
      <Page
        filters={{ ...NO_FILTERS, withLinks: true }}
        sort={{ field: 'stage', direction: 'asc' }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(container).toBeEmptyDOMElement()
  })
})
