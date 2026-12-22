import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { NO_FILTERS } from '@/lib/applications/filters'
import { DEFAULT_SORT } from '@/lib/applications/sort'

import { CandidatesToolbar } from '../candidates-toolbar'

import type { CandidateSort } from '@/lib/applications/sort'

// Figma Candidate-table-title (12542:399454).
function renderToolbar(
  canManage = true,
  onSortChange: (sort: CandidateSort) => void = vi.fn(),
): void {
  render(
    <CandidatesToolbar
      tab="all"
      onTabChange={vi.fn()}
      tabs={[
        { key: 'all', label: 'All Applicants', count: 0 },
        { key: 'hired', label: 'Hired', count: 0 },
      ]}
      onAddStage={canManage ? vi.fn() : undefined}
      tags={[]}
      filters={NO_FILTERS}
      onFiltersChange={vi.fn()}
      search=""
      onSearchChange={vi.fn()}
      sort={DEFAULT_SORT}
      onSortChange={onSortChange}
      view="list"
      onViewChange={vi.fn()}
    />,
  )
}

const classes = (el: Element): string[] => el.className.split(/\s+/)

describe('Candidates toolbar matches Figma', () => {
  it('puts "+" straight after the last tab, outside the tab list', () => {
    renderToolbar()
    const tablist = screen.getByRole('tablist', { name: 'Candidate stage' })
    const add = screen.getByRole('button', { name: 'Add new stage' })
    expect(tablist.contains(add)).toBe(false)
    // Its slot follows the tab list, inside the part that scrolls.
    expect(tablist.nextElementSibling?.firstElementChild).toBe(add)
    // Figma: IconButton, Tetiary, 24px.
    expect(classes(add)).toEqual(
      expect.arrayContaining(['h-[24px]', 'w-[24px]', 'hover:bg-bg-btn-default-tet-hover']),
    )
  })

  it('sets the tabs side by side with no gap, unlike the jobs bar', () => {
    renderToolbar()
    const list = classes(screen.getByRole('tablist', { name: 'Candidate stage' }))
    expect(list).toContain('gap-0')
    expect(list).not.toContain('gap-[4px]')
  })

  it('shows Filter and Sort as icons only on phones, keeping their names for screen readers', () => {
    renderToolbar()
    for (const name of ['Filter', 'Sort']) {
      const word = screen.getByText(name, { selector: 'span' })
      expect(word.className.split(/\s+/)).toContain('max-sm:sr-only')
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })

  it('keeps Filter, Sort and the view switch at the right end (no Stages)', () => {
    renderToolbar()
    const sort = screen.getByRole('button', { name: /Sort/ })
    const group = sort.parentElement as HTMLElement
    // Figma has Filter and Sort; Grid view is the user's addition (19 Dec).
    expect([...group.children].map((child) => child.textContent?.trim())).toEqual([
      'Filter',
      'Sort',
      'Grid view',
    ])
    expect(group.contains(screen.getByRole('button', { name: 'Add new stage' }))).toBe(false)
  })

  it('is the 37px row with the hairline under it, 20px before the first tab and 14px after Sort', () => {
    renderToolbar()
    const bar = screen.getByRole('tablist').closest('div.overflow-clip') as HTMLElement
    // 13px here plus the Tabs' own 7px start; 4px plus its 10px end.
    expect(classes(bar)).toEqual(
      expect.arrayContaining(['h-[37.5px]!', 'items-start!', 'pl-[13px]', 'pr-[4px]']),
    )
  })

  it('sets the 240px search 12px under the bar and 20px in, as in Figma', () => {
    renderToolbar()
    const wrapper = screen.getByPlaceholderText('Search').closest('div.w-\\[260px\\]')
    expect(wrapper).not.toBeNull()
    expect(classes(wrapper!)).toEqual(expect.arrayContaining(['pt-[12px]', 'pl-[20px]']))
  })

  it('leaves out "+" for someone who cannot manage stages, and Stages for everyone', () => {
    renderToolbar(false)
    expect(screen.queryByRole('button', { name: 'Add new stage' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Stages/ })).toBeNull()
  })

  // Figma 9596:450306 and 9596:450307: Text button, Underline Never, Wrapped Yes.
  it('draws Filter and Sort as wrapped text buttons that never underline', () => {
    renderToolbar()
    for (const name of ['Filter', 'Sort']) {
      const button = screen.getByRole('button', { name })
      expect(classes(button)).toEqual(
        expect.arrayContaining([
          'p-[6px]',
          'rounded-xs-4',
          'hover:bg-bg-transparent-light',
          'text-text-secondary',
        ]),
      )
      for (const el of [button, ...button.querySelectorAll('*')]) {
        expect(el.getAttribute('class') ?? '').not.toMatch(/(^|\s|:|\/)underline(\s|$)/)
      }
    }
  })

  // Figma 9596:450306 / 450307: both icons are 11px (Sort's was 10px until the
  // user's fix on 19 Dec), so the two buttons are the same height.
  it.each([
    ['Filter', 'funnel-outline'],
    ['Sort', 'bars-arrow-up-solid'],
  ])('draws %s with the 11px %s icon in an 11px slot', (name, icon) => {
    renderToolbar()
    const button = screen.getByRole('button', { name })
    const slot = button.firstElementChild as HTMLElement
    expect(slot.style.width).toBe('11px')
    expect(slot.style.height).toBe('11px')
    const glyph = slot.querySelector('[aria-hidden="true"]') as HTMLElement
    expect(glyph.style.maskImage).toContain(`/dashboard/icons/${icon}.svg`)
    expect(glyph.style.width).toBe('11px')
    expect(glyph.style.height).toBe('11px')
  })
})

describe('Candidates toolbar view switch', () => {
  it('offers the grid from the list and the list from the grid, like the jobs bar', () => {
    const onViewChange = vi.fn()
    const { rerender } = render(
      <CandidatesToolbar
        tab="all"
        onTabChange={vi.fn()}
        tabs={[{ key: 'all', label: 'All Applicants', count: 0 }]}
        tags={[]}
        filters={NO_FILTERS}
        onFiltersChange={vi.fn()}
        search=""
        onSearchChange={vi.fn()}
        sort={DEFAULT_SORT}
        onSortChange={vi.fn()}
        view="list"
        onViewChange={onViewChange}
      />,
    )
    const toGrid = screen.getByRole('button', { name: 'Grid view' })
    expect(classes(toGrid)).toEqual(expect.arrayContaining(['p-[6px]', 'rounded-xs-4']))
    fireEvent.click(toGrid)
    expect(onViewChange).toHaveBeenLastCalledWith('grid')
    rerender(
      <CandidatesToolbar
        tab="all"
        onTabChange={vi.fn()}
        tabs={[{ key: 'all', label: 'All Applicants', count: 0 }]}
        tags={[]}
        filters={NO_FILTERS}
        onFiltersChange={vi.fn()}
        search=""
        onSearchChange={vi.fn()}
        sort={DEFAULT_SORT}
        onSortChange={vi.fn()}
        view="grid"
        onViewChange={onViewChange}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'List view' }))
    expect(onViewChange).toHaveBeenLastCalledWith('list')
  })
})

describe('Candidates toolbar menus', () => {
  it('opens Filter on the page itself, where the tab bar cannot cut it off, and closes it again', () => {
    renderToolbar()
    const filter = screen.getByRole('button', { name: 'Filter' })
    fireEvent.click(filter)
    const panel = screen.getByRole('listbox', { name: 'Filter by' })
    const bar = screen.getByRole('tablist').closest('div.overflow-clip') as HTMLElement
    expect(bar.contains(panel)).toBe(false)
    expect(panel.closest('.fixed')).not.toBeNull()
    expect(filter).toHaveAttribute('aria-expanded', 'true')
    // The trigger counts as inside, so a press on it toggles instead of
    // closing and opening again.
    fireEvent.pointerDown(filter)
    fireEvent.click(filter)
    expect(screen.queryByRole('listbox', { name: 'Filter by' })).toBeNull()
    expect(filter).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes Filter on Escape', () => {
    renderToolbar()
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('listbox', { name: 'Filter by' })).toBeNull()
  })

  it('opens a "Sort by" menu with the order shown and picks a new one', () => {
    const onSortChange = vi.fn()
    renderToolbar(true, onSortChange)
    fireEvent.click(screen.getByRole('button', { name: 'Sort' }))
    const menu = screen.getByRole('listbox', { name: 'Sort by' })
    const bar = screen.getByRole('tablist').closest('div.overflow-clip') as HTMLElement
    expect(bar.contains(menu)).toBe(false)
    expect(screen.getByRole('option', { name: 'Date applied' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    // Newest first is Descending.
    expect(screen.getByRole('option', { name: 'Descending Order' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('option', { name: 'Ascending Order' })).toHaveAttribute(
      'aria-selected',
      'false',
    )
    fireEvent.click(screen.getByRole('option', { name: 'Ascending Order' }))
    expect(onSortChange).toHaveBeenLastCalledWith({ field: 'date', direction: 'asc' })
    // Each field starts its own way round: most experienced, first stage.
    fireEvent.click(screen.getByRole('option', { name: 'Years of experience' }))
    expect(onSortChange).toHaveBeenLastCalledWith({ field: 'experience', direction: 'desc' })
    fireEvent.click(screen.getByRole('option', { name: 'Stage' }))
    expect(onSortChange).toHaveBeenLastCalledWith({ field: 'stage', direction: 'asc' })
  })
})
