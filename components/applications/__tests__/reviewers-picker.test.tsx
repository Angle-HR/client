import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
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

  describe('closes 500ms after the mouse leaves', () => {
    const chip = () => screen.getByRole('button', { name: /Change team/ })
    const list = () => screen.queryByRole('listbox', { name: 'Team' })
    const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
    afterEach(() => vi.useRealTimers())

    it('from the chip, at 500ms and not before', () => {
      vi.useFakeTimers()
      open([])
      fireEvent.pointerLeave(chip(), { pointerType: 'mouse' })
      wait(499)
      expect(list()).not.toBeNull()
      wait(1)
      expect(list()).toBeNull()
      expect(chip().getAttribute('aria-expanded')).toBe('false')
    })

    it('stays open while the mouse crosses from the chip into the list, then closes after it leaves the list', () => {
      vi.useFakeTimers()
      open([])
      const option = screen.getAllByRole('option')[0]!
      fireEvent.pointerOut(chip(), { pointerType: 'mouse', relatedTarget: option })
      fireEvent.pointerOver(option, { pointerType: 'mouse', relatedTarget: chip() })
      wait(2000)
      expect(list()).not.toBeNull()
      fireEvent.pointerLeave(option, { pointerType: 'mouse' })
      wait(500)
      expect(list()).toBeNull()
    })

    it('stays open when the mouse comes back in time', () => {
      vi.useFakeTimers()
      open([])
      fireEvent.pointerLeave(chip(), { pointerType: 'mouse' })
      wait(300)
      fireEvent.pointerEnter(chip(), { pointerType: 'mouse' })
      wait(1000)
      expect(list()).not.toBeNull()
    })

    it('leaves touch alone', () => {
      vi.useFakeTimers()
      open([])
      fireEvent.pointerLeave(chip(), { pointerType: 'touch' })
      wait(1000)
      expect(list()).not.toBeNull()
    })
  })
})
