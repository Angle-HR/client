import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { NO_FILTERS, type CandidateFilters } from '@/lib/applications/filters'

import { FilterMenu } from '../filter-menu'

import type { Tag } from '@/lib/applications/pipeline'

afterEach(cleanup)

const TAGS: Tag[] = [
  { id: 't1', name: 'Referral', color: 'green' },
  { id: 't2', name: 'Senior', color: 'blue' },
]

let latest: CandidateFilters
function Page({ tags = TAGS }: { tags?: Tag[] }): ReactElement {
  const [value, setValue] = useState(NO_FILTERS)
  return (
    <FilterMenu
      tags={tags}
      value={value}
      onChange={(next) => {
        latest = next
        setValue(next)
      }}
    />
  )
}

const openMenu = (): HTMLElement => {
  fireEvent.click(screen.getByRole('button', { name: /Filter/ }))
  return screen.getByRole('listbox', { name: 'Filter by' })
}
const row = (name: string | RegExp): HTMLElement => screen.getByRole('option', { name })

describe('candidates Filter menu', () => {
  it('lists Tag, then the filters that are on or off', () => {
    render(<Page />)
    const rows = within(openMenu()).getAllByRole('option')
    expect(rows.map((item) => item.textContent)).toEqual([
      'Tag',
      'Following',
      'Starred',
      'New applicants',
      'Reviewed',
      'Not reviewed',
      'With links',
    ])
  })

  it('ticks a row on a click, counts it on the button, and unticks it again', () => {
    render(<Page />)
    openMenu()
    fireEvent.click(row('New applicants'))
    expect(latest).toEqual({ ...NO_FILTERS, unopened: true })
    expect(row('New applicants')).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(row('Starred'))
    expect(screen.getByRole('button', { name: /Filter/ })).toHaveTextContent('Filter · 2')
    fireEvent.click(row('New applicants'))
    expect(latest).toEqual({ ...NO_FILTERS, starred: true })
  })

  it('opens the tags as the pointer reaches Tag, without moving focus, and closes them on another row', () => {
    render(<Page />)
    openMenu()
    const before = document.activeElement
    fireEvent.pointerMove(row('Tag'), { pointerType: 'mouse' })
    expect(screen.getByRole('listbox', { name: 'Tag' })).toBeInTheDocument()
    expect(document.activeElement).toBe(before)
    fireEvent.pointerMove(row('Starred'), { pointerType: 'mouse' })
    expect(screen.queryByRole('listbox', { name: 'Tag' })).toBeNull()
  })

  it('takes several tags, counted as one filter, and Clear filters drops everything', () => {
    render(<Page />)
    openMenu()
    fireEvent.click(row('Tag'))
    expect(screen.getByLabelText('Search tags')).toHaveFocus()
    const list = within(screen.getByRole('listbox', { name: 'Tag' }))
    fireEvent.click(list.getByText('Referral'))
    fireEvent.click(list.getByText('Senior'))
    expect(latest.tags).toEqual(['t1', 't2'])
    expect(screen.getByRole('button', { name: /Filter/ })).toHaveTextContent('Filter · 1')
    fireEvent.click(row('Clear filters'))
    expect(latest).toEqual(NO_FILTERS)
  })

  it('searches the tags, and says when the workspace has none', () => {
    const { unmount } = render(<Page />)
    openMenu()
    fireEvent.click(row('Tag'))
    fireEvent.change(screen.getByLabelText('Search tags'), {
      target: { value: 'sen' },
    })
    const list = screen.getByRole('listbox', { name: 'Tag' })
    expect(within(list).queryByText('Referral')).toBeNull()
    expect(within(list).getByText('Senior')).toBeInTheDocument()
    unmount()
    render(<Page tags={[]} />)
    openMenu()
    fireEvent.click(row('Tag'))
    expect(screen.getByText('No tags yet')).toBeInTheDocument()
  })

  it('swaps the tags in with a Back header where neither side has room', () => {
    const { innerWidth } = window
    window.innerWidth = 170
    try {
      render(<Page />)
      const menu = openMenu()
      fireEvent.click(row('Tag'))
      expect(menu).not.toBeVisible()
      expect(screen.getByRole('listbox', { name: 'Tag' })).toBeVisible()
      fireEvent.click(screen.getByRole('button', { name: 'Back' }))
      expect(screen.queryByRole('listbox', { name: 'Tag' })).toBeNull()
      expect(menu).toBeVisible()
      expect(menu).toHaveFocus()
    } finally {
      window.innerWidth = innerWidth
    }
  })
})
