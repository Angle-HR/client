import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { JobsTable, type JobsTableProps } from '../jobs-table'

import type { Job, JobStatus } from '@/lib/jobs/types'

const ME = { id: 'u-me', name: 'Alice Morgan', colour: 'blue' as const }

function job(id: string, title: string, status: JobStatus): Job {
  return {
    id,
    title,
    department: 'Design',
    employmentType: 'Full-time',
    location: 'UK',
    workplace: 'Hybrid',
    status,
    managers: [ME],
    createdBy: ME,
    totalApplicants: 30,
    newApplicants: 7,
    postedAt: '2026-10-15',
    createdAt: '2026-10-15',
    lastModifiedAt: '2026-10-15',
    lastViewedAt: '2026-10-15',
  }
}

function renderTable(overrides: Partial<JobsTableProps> = {}) {
  const props: JobsTableProps = {
    groups: [
      {
        status: 'open',
        jobs: [job('j1', 'Visual Designer', 'open'), job('j2', 'Product Manager', 'open')],
      },
      { status: 'paused', jobs: [job('j3', 'UX Researcher', 'paused')] },
    ],
    selectedIds: new Set(),
    menuJobId: null,
    onSelect: vi.fn(),
    onOpenMenu: vi.fn(),
    onOpenJob: vi.fn(),
    ...overrides,
  }
  render(<JobsTable {...props} />)
  return props
}

const row = (title: string) =>
  screen.getByRole('checkbox', { name: `Select ${title}` }).closest('[role=row]') as HTMLElement

describe('Jobs table: Shift-click ticks a run', () => {
  it('a plain click on a row opens the job', () => {
    const { onOpenJob, onSelect } = renderTable()
    fireEvent.click(within(row('UX Researcher')).getAllByRole('cell')[2]!)
    expect(onOpenJob).toHaveBeenCalledWith('j3')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('Shift-click on a row or its title ticks the run instead of opening the job', () => {
    const { onOpenJob, onSelect } = renderTable()
    fireEvent.click(within(row('UX Researcher')).getAllByRole('cell')[2]!, { shiftKey: true })
    expect(onSelect).toHaveBeenLastCalledWith('j3', { range: true })
    fireEvent.click(screen.getByRole('button', { name: 'Product Manager' }), { shiftKey: true })
    expect(onSelect).toHaveBeenLastCalledWith('j2', { range: true })
    expect(onOpenJob).not.toHaveBeenCalled()
  })

  it('Shift-click on a checkbox ticks the run; a plain click ticks it alone', () => {
    const { onSelect } = renderTable()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select UX Researcher' }), {
      shiftKey: true,
    })
    expect(onSelect).toHaveBeenLastCalledWith('j3', { range: true })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Visual Designer' }))
    expect(onSelect).toHaveBeenLastCalledWith('j1', { range: false })
  })

  it('Shift on a press does not stretch the page’s text selection', () => {
    renderTable()
    expect(fireEvent.mouseDown(row('Visual Designer'), { shiftKey: true })).toBe(false)
    expect(fireEvent.mouseDown(row('Visual Designer'))).toBe(true)
  })

  it('keeps each group’s header pinned to the top while its group scrolls', () => {
    renderTable()
    const header = screen.getByRole('button', { name: /Paused jobs/ }).closest('[role=row]')!
    expect(header).toHaveClass('sticky', 'top-0', 'bg-bg-secondary')
  })
})

describe('Jobs table: sideways scrolling', () => {
  it('keeps the titles and group names in place, and nothing else', () => {
    renderTable()
    const [title, ...others] = within(row('UX Researcher')).getAllByRole('cell')
    expect(title).toHaveClass('sticky', 'w-(--table-lead-width)')
    for (const cell of others) expect(cell).not.toHaveClass('sticky')
    expect(screen.getByRole('button', { name: /Paused jobs/ })).toHaveClass('sticky')
  })
})

describe('Jobs table: right-click', () => {
  it('opens the row’s menu at the pointer in place of the browser’s', () => {
    const { onOpenMenu, onOpenJob } = renderTable()
    const event = fireEvent.contextMenu(within(row('UX Researcher')).getAllByRole('cell')[2]!, {
      clientX: 420,
      clientY: 300,
    })
    expect(event).toBe(false)
    expect(onOpenMenu).toHaveBeenCalledWith(
      'j3',
      expect.objectContaining({ left: 420, top: 300 }),
      true,
    )
    expect(onOpenJob).not.toHaveBeenCalled()
  })
})

describe('Jobs table: dragging rows to another group (after Linear; not in Figma)', () => {
  // jsdom does no layout, so the hit test is told what is under the pointer.
  let under: Element | null = null
  Object.defineProperty(document, 'elementsFromPoint', {
    configurable: true,
    value: () => (under ? [under] : []),
  })
  const group = (status: string) =>
    document.querySelector<HTMLElement>(`[data-board-column="${status}"]`)!
  const pill = () => document.querySelector<HTMLElement>('[data-board-lifted]')
  function dragTo(from: HTMLElement, target: Element | null) {
    fireEvent.pointerDown(from, {
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 100,
      clientY: 100,
    })
    under = target
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 140, clientY: 160 })
  }
  const release = () => fireEvent.pointerUp(window, { pointerId: 1 })

  it('a held row shows a pill with its status glyph and title, and lights up the group under it', () => {
    renderTable({ onMoveJobs: vi.fn() })
    dragTo(row('UX Researcher'), group('open'))
    expect(pill()).toHaveTextContent('UX Researcher')
    expect(group('open')).toHaveClass('bg-bg-table-open')
    expect(group('paused').className).not.toMatch(/bg-bg-table-/)
    release()
  })

  it('letting go over another group moves the job there', () => {
    const onMoveJobs = vi.fn()
    renderTable({ onMoveJobs })
    dragTo(row('UX Researcher'), group('open'))
    release()
    expect(onMoveJobs).toHaveBeenCalledWith(['j3'], 'open')
  })

  it('a ticked row takes every ticked job, and the pill counts them', () => {
    const onMoveJobs = vi.fn()
    renderTable({ onMoveJobs, selectedIds: new Set(['j1', 'j2']) })
    dragTo(row('Product Manager'), group('paused'))
    expect(pill()).toHaveTextContent('2 jobs')
    release()
    expect(onMoveJobs).toHaveBeenCalledWith(['j1', 'j2'], 'paused')
  })

  it('an unticked row goes alone, whatever else is ticked', () => {
    const onMoveJobs = vi.fn()
    renderTable({ onMoveJobs, selectedIds: new Set(['j1', 'j2']) })
    dragTo(row('UX Researcher'), group('open'))
    release()
    expect(onMoveJobs).toHaveBeenCalledWith(['j3'], 'open')
  })

  it('does nothing over its own group, or after Escape', () => {
    const onMoveJobs = vi.fn()
    renderTable({ onMoveJobs })
    dragTo(row('UX Researcher'), group('paused'))
    release()
    dragTo(row('UX Researcher'), group('open'))
    fireEvent.keyDown(window, { key: 'Escape' })
    release()
    expect(onMoveJobs).not.toHaveBeenCalled()
  })

  it('never takes a job into Draft, nor lights it up', () => {
    const onMoveJobs = vi.fn()
    renderTable({
      onMoveJobs,
      groups: [
        { status: 'paused', jobs: [job('j3', 'UX Researcher', 'paused')] },
        { status: 'draft', jobs: [] },
      ],
    })
    dragTo(row('UX Researcher'), group('draft'))
    expect(group('draft').className).not.toMatch(/bg-bg-table-/)
    release()
    expect(onMoveJobs).not.toHaveBeenCalled()
  })

  it('the click that ends a drag does not open the job', () => {
    const onOpenJob = vi.fn()
    renderTable({ onMoveJobs: vi.fn(), onOpenJob })
    dragTo(row('UX Researcher'), group('open'))
    release()
    fireEvent.click(row('UX Researcher'))
    expect(onOpenJob).not.toHaveBeenCalled()
  })

  it('rows stay put, and keep their text selectable, without onMoveJobs', () => {
    renderTable()
    expect(row('UX Researcher')).not.toHaveClass('select-none')
    expect(document.querySelector('[data-board-column]')).toBeNull()
    dragTo(row('UX Researcher'), null)
    expect(pill()).toBeNull()
  })
})
