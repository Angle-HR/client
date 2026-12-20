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

function renderTable() {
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
