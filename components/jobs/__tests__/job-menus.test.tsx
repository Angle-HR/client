import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ColumnMenu, JobRowMenu } from '../job-menus'

import type { Job } from '@/lib/jobs/types'

const person = { name: 'Ada Obi', colour: 'blue' } as Job['createdBy']
const job = {
  id: 'job-1',
  title: 'Product Designer',
  department: 'Design',
  employmentType: '',
  location: 'Lagos',
  workplace: '',
  status: 'open',
  managers: [person],
  createdBy: person,
  totalApplicants: 0,
  newApplicants: 0,
  postedAt: '2026-12-01',
  createdAt: '2026-12-01',
  lastModifiedAt: '2026-12-01',
  lastViewedAt: '2026-12-01',
} as Job

const anchor = { top: 100, left: 400, right: 424, bottom: 124 }

describe('job menus on the design system panel', () => {
  it('draws the row menu as a FloatingInput with 24px list items', () => {
    render(
      <JobRowMenu
        job={job}
        anchor={anchor}
        onAction={() => {}}
        onChangeStatus={() => {}}
        onClose={() => {}}
      />,
    )
    const panel = document.querySelector('[data-floating-panel]')
    expect(panel).not.toBeNull()
    expect(panel?.getAttribute('style')).toContain('width: 190px')
    const rows = screen.getAllByRole('option')
    expect(rows.length).toBeGreaterThan(5)
    for (const row of rows) expect(row.className).toContain('h-[24px]')
    // The status rows sit under the design system's section title.
    expect(screen.getByRole('group', { name: 'Change status' })).toBeTruthy()
    // Delete is the danger row.
    expect(screen.getByRole('option', { name: 'Delete' }).className).toContain('hover:bg-bg-danger')
    // The popover itself draws no surface of its own any more.
    expect(panel?.parentElement?.className).not.toContain('bg-bg-secondary')
  })

  it('takes focus on the list and runs a row with the arrow keys and Enter', () => {
    const onAction = vi.fn()
    const onClose = vi.fn()
    render(
      <JobRowMenu
        job={job}
        anchor={anchor}
        onAction={onAction}
        onChangeStatus={() => {}}
        onClose={onClose}
      />,
    )
    const list = screen.getByRole('listbox', { name: 'Actions for Product Designer' })
    expect(document.activeElement).toBe(list)
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(screen.getByRole('option', { name: 'Edit Job' }).hasAttribute('data-active')).toBe(true)
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(onAction).toHaveBeenCalledWith('edit')
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on Escape and runs a row on click', () => {
    const onClose = vi.fn()
    const onSelectAll = vi.fn()
    render(
      <ColumnMenu
        label="Open column"
        anchor={anchor}
        onSelectAll={onSelectAll}
        onExport={() => {}}
        onClose={onClose}
      />,
    )
    fireEvent.click(screen.getByRole('option', { name: 'Select all in column' }))
    expect(onSelectAll).toHaveBeenCalled()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
