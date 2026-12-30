import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SelectionToolbar } from '@/components/jobs/selection-toolbar'

afterEach(cleanup)

const renderBar = (showClosingDate: boolean, onChangeClosingDate = vi.fn()) =>
  render(
    <SelectionToolbar
      count={2}
      statusOptions={['closed']}
      showClosingDate={showClosingDate}
      onChangeStatus={() => {}}
      onChangeClosingDate={onChangeClosingDate}
      onDelete={() => {}}
      onClear={() => {}}
    />,
  )

describe('the jobs selection toolbar (Figma Table/SelectionToolbar 7075:115583)', () => {
  it('offers Change closing date when asked to, and runs it', () => {
    const onChangeClosingDate = vi.fn()
    renderBar(true, onChangeClosingDate)
    fireEvent.click(screen.getByRole('button', { name: 'Change closing date' }))
    expect(onChangeClosingDate).toHaveBeenCalledTimes(1)
  })

  it('leaves it out for Tier 2 and Tier 3, or a selection with no open job', () => {
    renderBar(false)
    expect(screen.queryByRole('button', { name: 'Change closing date' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Change status' })).toBeTruthy()
  })

  it('keeps only Assign, Duplicate and Delete when every ticked job is a draft', () => {
    render(
      <SelectionToolbar
        count={2}
        statusOptions={['open']}
        onlyDrafts
        showClosingDate={false}
        onChangeStatus={() => {}}
        onDelete={() => {}}
        onClear={() => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Change status' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Delete selected jobs' })).toBeTruthy()
    // Two actions: both on the bar, no ellipsis (the user's call, 29 Dec).
    expect(screen.getByRole('button', { name: 'Assign to…' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Duplicate' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull()
  })

  it('shows at most two actions on the bar, Change status included', () => {
    render(
      <SelectionToolbar
        count={2}
        statusOptions={['open']}
        showClosingDate={false}
        onChangeStatus={() => {}}
        onDelete={() => {}}
        onClear={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: /Change status/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Assign to…' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Duplicate' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
    expect(screen.getAllByRole('menuitem').map((row) => row.textContent)).toEqual([
      'Duplicate',
      'Copy links',
      'Export selection',
    ])
  })

  it('puts every other action behind the ellipsis when status and closing date fill the bar', () => {
    render(
      <SelectionToolbar
        count={1}
        statusOptions={['open']}
        showClosingDate
        onChangeStatus={() => {}}
        onDelete={() => {}}
        onClear={() => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Assign to…' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
    expect(screen.getAllByRole('menuitem').map((row) => row.textContent)).toEqual([
      'Assign to…',
      'Duplicate',
      'Copy links',
      'Export selection',
    ])
  })

  it('is as wide as its buttons, so they never squeeze into each other', () => {
    // Placed at left 50%, the bar would otherwise get only half the page.
    renderBar(true)
    const bar = screen.getByRole('toolbar', { name: 'Selected jobs' })
    expect(bar).toHaveClass('w-max', 'left-1/2', '-translate-x-1/2')
  })
})
