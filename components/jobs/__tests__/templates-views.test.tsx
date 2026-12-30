import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SelectionToolbar } from '@/components/jobs/selection-toolbar'
import {
  TemplatesBoard,
  type TemplatesBoardProps,
} from '@/components/jobs/templates/templates-board'
import {
  TemplatesTable,
  type TemplatesTableProps,
} from '@/components/jobs/templates/templates-table'

import type { JobTemplate } from '@/lib/jobs/templates'

afterEach(cleanup)

const ME = { id: 'u-me', name: 'Justus', colour: 'blue' as const }

function template(id: string, title: string, pinned: boolean): JobTemplate {
  return {
    id,
    title,
    department: 'Design',
    employmentType: 'Part-time',
    createdBy: ME,
    visibility: 'Everyone',
    timesUsed: 5,
    lastUsedAt: '2026-10-15',
    pinned,
    ownedByMe: true,
  }
}

const GROUPS = [
  { key: 'pinned' as const, templates: [template('t1', 'Marketing Specialist', true)] },
  {
    key: 'others' as const,
    templates: [
      template('t2', 'Frontend Developer', false),
      template('t3', 'Content Strategist', false),
    ],
  },
]

function renderTable(overrides: Partial<TemplatesTableProps> = {}) {
  const props: TemplatesTableProps = {
    groups: GROUPS,
    selectedIds: new Set(),
    menuTemplateId: null,
    onSelect: vi.fn(),
    onOpenMenu: vi.fn(),
    onOpen: vi.fn(),
    ...overrides,
  }
  render(<TemplatesTable {...props} />)
  return props
}

const row = (title: string) =>
  screen.getByRole('checkbox', { name: `Select ${title}` }).closest('[role=row]') as HTMLElement

describe('Templates list: works as the jobs list does', () => {
  it('Pinned comes first, then Others (Figma dev note 8928:518379)', () => {
    renderTable()
    const headers = screen.getAllByRole('button', { name: /Pinned|Others/ })
    expect(headers.map((h) => h.textContent)).toEqual([
      expect.stringContaining('Pinned'),
      expect.stringContaining('Others'),
    ])
  })

  it('a plain click on a row opens the template', () => {
    const { onOpen, onSelect } = renderTable()
    fireEvent.click(within(row('Content Strategist')).getAllByRole('cell')[2]!)
    expect(onOpen).toHaveBeenCalledWith('t3')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('Shift-click on a row, or Shift on its checkbox, ticks a run', () => {
    const { onSelect, onOpen } = renderTable()
    fireEvent.click(within(row('Content Strategist')).getAllByRole('cell')[2]!, { shiftKey: true })
    expect(onSelect).toHaveBeenLastCalledWith('t3', { range: true })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Frontend Developer' }), {
      shiftKey: true,
    })
    expect(onSelect).toHaveBeenLastCalledWith('t2', { range: true })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Marketing Specialist' }))
    expect(onSelect).toHaveBeenLastCalledWith('t1', { range: false })
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('a right-click opens the row’s menu at the pointer, not the browser’s', () => {
    const { onOpenMenu } = renderTable()
    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 300,
      clientY: 120,
    })
    row('Frontend Developer').dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(onOpenMenu).toHaveBeenCalledWith('t2', expect.objectContaining({ x: 300, y: 120 }), true)
  })

  it('shows Figma’s Visibility glyph: a globe for Everyone', () => {
    renderTable()
    const cell = within(row('Frontend Developer')).getByText('Everyone').closest('[role=cell]')!
    expect(cell.innerHTML).toContain('globe-alt-solid')
  })

  it('rows can be dragged only when there is somewhere to drop them', () => {
    renderTable()
    expect(row('Frontend Developer')).not.toHaveClass('select-none')
    cleanup()
    renderTable({ onMove: vi.fn() })
    expect(row('Frontend Developer')).toHaveClass('select-none')
    expect(row('Frontend Developer').closest('[data-board-column]')).toHaveAttribute(
      'data-board-column',
      'others',
    )
  })
})

function renderBoard(overrides: Partial<TemplatesBoardProps> = {}) {
  const props: TemplatesBoardProps = {
    groups: GROUPS,
    selectedIds: new Set(),
    menuColumn: null,
    menuTemplateId: null,
    onSelect: vi.fn(),
    onOpen: vi.fn(),
    onOpenMenu: vi.fn(),
    onOpenColumnMenu: vi.fn(),
    onMove: vi.fn(),
    ...overrides,
  }
  render(<TemplatesBoard {...props} />)
  return props
}

describe('Templates grid: works as the jobs board does', () => {
  it('a click opens the template; Shift-click picks it', () => {
    const { onOpen, onSelect } = renderBoard()
    const card = screen.getByRole('article', { name: 'Frontend Developer' })
    fireEvent.click(card)
    expect(onOpen).toHaveBeenCalledWith('t2')
    fireEvent.click(card, { shiftKey: true })
    expect(onSelect).toHaveBeenCalledWith('t2', { range: true })
    fireEvent.click(card, { metaKey: true })
    expect(onSelect).toHaveBeenLastCalledWith('t2', { range: false })
  })

  it('a right-click opens the template’s menu; the column’s ··· opens its menu', () => {
    const { onOpenMenu, onOpenColumnMenu } = renderBoard()
    fireEvent.contextMenu(screen.getByRole('article', { name: 'Content Strategist' }), {
      clientX: 40,
      clientY: 50,
    })
    expect(onOpenMenu).toHaveBeenCalledWith('t3', expect.objectContaining({ x: 40, y: 50 }), true)
    fireEvent.click(screen.getByRole('button', { name: 'Pinned column actions' }))
    expect(onOpenColumnMenu).toHaveBeenCalledWith('pinned', expect.anything())
  })
})

describe('Selection bar, Figma’s Template Jobs variant (8928:567794)', () => {
  const renderBar = (pin: 'pin' | 'unpin' | null) => {
    const handlers = { onPin: vi.fn(), onDuplicate: vi.fn(), onDelete: vi.fn(), onClear: vi.fn() }
    render(<SelectionToolbar kind="templates" count={2} pin={pin} {...handlers} />)
    return handlers
  }

  it('offers Pin, Duplicate, delete and close', () => {
    const { onPin, onDuplicate, onDelete, onClear } = renderBar('pin')
    const bar = screen.getByRole('toolbar', { name: 'Selected templates' })
    expect(
      within(bar)
        .getAllByRole('button')
        .map((b) => b.textContent || b.getAttribute('aria-label')),
    ).toEqual(['Pin', 'Duplicate', 'Delete selected templates', 'Clear selection'])
    fireEvent.click(within(bar).getByRole('button', { name: 'Pin' }))
    fireEvent.click(within(bar).getByRole('button', { name: 'Duplicate' }))
    fireEvent.click(within(bar).getByRole('button', { name: 'Delete selected templates' }))
    fireEvent.click(within(bar).getByRole('button', { name: 'Clear selection' }))
    for (const handler of [onPin, onDuplicate, onDelete, onClear])
      expect(handler).toHaveBeenCalledTimes(1)
  })

  it('says Unpin for a pinned selection, and neither for a mix', () => {
    renderBar('unpin')
    expect(screen.getByRole('button', { name: 'Unpin' })).toBeInTheDocument()
    cleanup()
    renderBar(null)
    expect(screen.queryByRole('button', { name: /^(Pin|Unpin)$/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Duplicate' })).toBeInTheDocument()
  })
})
