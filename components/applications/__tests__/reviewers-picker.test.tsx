import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ReviewersPicker } from '@/components/applications/reviewers-picker'

import type { ReviewerOption } from '@/components/applications/reviewers-picker'

const people: ReviewerOption[] = [
  { id: 'u-1', name: 'Alice Morgan', colour: 'orange' },
  { id: 'u-2', name: 'Bob Okafor', colour: 'yellow' },
  { id: 'u-3', name: 'Diana Reyes', colour: 'blue' },
]

function open(selectedIds: string[], onChange = vi.fn()) {
  render(
    <ReviewersPicker
      people={people}
      selectedIds={selectedIds}
      onChange={onChange}
      label="Alice Morgan"
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: /Change team/ }))
  return onChange
}

afterEach(cleanup)

describe('ReviewersPicker', () => {
  it('opens a list of everyone, with the current reviewers ticked', () => {
    open(['u-1'])
    const options = screen.getAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining('Alice Morgan'),
      expect.stringContaining('Bob Okafor'),
      expect.stringContaining('Diana Reyes'),
    ])
    expect(options.map((option) => option.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ])
    expect(screen.getByRole('button', { name: /Change team/ }).getAttribute('aria-expanded')).toBe(
      'true',
    )
  })

  it('adds someone unticked and removes someone ticked', () => {
    const onChange = open(['u-1'])
    const [alice, , diana] = screen.getAllByRole('option')
    fireEvent.click(diana as HTMLElement)
    expect(onChange).toHaveBeenLastCalledWith(['u-1', 'u-3'])
    fireEvent.click(alice as HTMLElement)
    expect(onChange).toHaveBeenLastCalledWith([])
  })

  it('narrows the list as you type, and says when nothing matches', () => {
    open([])
    const search = screen.getByRole('combobox', { name: 'Search people' })
    fireEvent.change(search, { target: { value: 'bob' } })
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      expect.stringContaining('Bob Okafor'),
    ])
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('No matches')).toBeTruthy()
  })
})
