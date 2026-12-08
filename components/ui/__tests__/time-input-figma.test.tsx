import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { EMPTY_TIME, formatTime, TimeInput, timeOptions, type TimeParts } from '../input/time-input'
import { TIME_LAYOUT, TIME_LIST, TIME_SEGMENTS, TIME_STATES } from '../input/time-input.figma'

const FILLED: TimeParts = { hour: '11', minute: '30', period: 'AM' }
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)
const noop = () => {}
const field = () => screen.getByRole('group')
const openList = () => fireEvent.click(screen.getByRole('button', { name: 'Choose a time' }))

describe('TimeInput matches Figma (11920:435682)', () => {
  it(`the ${TIME_LAYOUT.height}px field: padding ${TIME_LAYOUT.paddingX} − 1px, radius ${TIME_LAYOUT.radius}, ${TIME_SEGMENTS.gap}px apart, Body M`, () => {
    render(<TimeInput label="Time" value={EMPTY_TIME} onChange={noop} />)
    const c = classes(field())
    expect(c).toContain(`h-[${TIME_LAYOUT.height}px]`)
    expect(c).toContain(`pl-[${TIME_LAYOUT.paddingX - 1}px]`)
    expect(c).toContain('pr-0')
    expect(c).toContain(`gap-[${TIME_SEGMENTS.gap}px]`)
    expect(c).toContain(`rounded-sm-${TIME_LAYOUT.radius}`)
    expect(classes(screen.getByLabelText('Hour'))).toContain(`md:${TIME_LAYOUT.text.utility}`)
  })

  it('00 : 00 ⋅ AM, the separators in text/light and 4px wide', () => {
    const { container } = render(<TimeInput label="Time" value={EMPTY_TIME} onChange={noop} />)
    for (const glyph of [TIME_SEGMENTS.colon, TIME_SEGMENTS.dot]) {
      const separator = [...container.querySelectorAll('[aria-hidden="true"]')].find(
        (el) => el.textContent === glyph,
      )!
      expect(classes(separator)).toContain(`text-${TIME_SEGMENTS.separatorColour}`)
      expect(classes(separator)).toContain(`w-[${TIME_SEGMENTS.separatorWidth}px]`)
    }
    expect(screen.getByLabelText('Hour').getAttribute('placeholder')).toBe('00')
    expect(screen.getByLabelText('Minute').getAttribute('placeholder')).toBe('00')
    expect(screen.getByLabelText('AM or PM').getAttribute('placeholder')).toBe('AM')
  })

  it('the clock: a Tertiary 32px icon button with the outline clock in text/input/icon-suffix', () => {
    render(<TimeInput label="Time" value={EMPTY_TIME} onChange={noop} />)
    const button = screen.getByRole('button', { name: 'Choose a time' })
    expect(button.className).toContain('bg-bg-btn-default-tet-rest')
    expect(classes(button)).toContain('h-[32px]')
    expect(button.innerHTML).toContain(TIME_LAYOUT.clockIcon)
    expect(button.innerHTML).toContain('text-text-input-icon-suffix')
  })

  it('empty, filled, open, error and disabled use the text input tokens', () => {
    const { rerender } = render(<TimeInput label="Time" value={EMPTY_TIME} onChange={noop} />)
    expect(classes(field())).toContain(`bg-${TIME_STATES.placeholder.bg}`)
    expect(classes(field())).toContain(`border-${TIME_STATES.placeholder.border}`)
    rerender(<TimeInput label="Time" value={FILLED} onChange={noop} />)
    expect(classes(field())).toContain(`border-${TIME_STATES.filled.border}`)
    openList()
    // Open: Figma's Hover field.
    expect(classes(field())).toContain(`border-${TIME_STATES.hover.border}`)
    rerender(<TimeInput label="Time" value={FILLED} onChange={noop} errorText="Too early" />)
    expect(classes(field())).toContain(`border-${TIME_STATES.error.border}`)
    expect(screen.getByRole('alert').textContent).toContain('Too early')
    rerender(<TimeInput label="Time" value={FILLED} onChange={noop} disabled />)
    expect(classes(field())).toContain(`bg-${TIME_STATES.disabled.bg}`)
  })

  it('the list: Slots Large on bg/light, 139px tall, 24px Selected rows, a check on the chosen time', () => {
    render(<TimeInput label="Time" value={FILLED} onChange={noop} />)
    openList()
    const list = screen.getByRole('listbox')
    const card = list.closest('.rounded-xl-14')!
    expect(classes(card)).toContain('shadow-lg')
    expect(classes(card)).toContain('bg-bg-light')
    expect(classes(card)).toContain(`max-h-[${TIME_LIST.height}px]`)
    const rows = screen.getAllByRole('option')
    expect(rows).toHaveLength(48)
    expect(classes(rows[0]!)).toContain('h-[24px]')
    const chosen = rows.filter((row) => row.getAttribute('aria-selected') === 'true')
    expect(chosen.map((row) => row.textContent)).toEqual(['11:30 AM'])
    expect(chosen[0]!.querySelector('[data-list-item-trailing]')?.innerHTML).toContain(
      TIME_LIST.check,
    )
    // Opening marks the chosen time with its check only, as Figma draws it.
    expect(classes(chosen[0]!)).not.toContain('bg-bg-transparent-light')
  })
})

describe('TimeInput behaviour (not in Figma)', () => {
  it('lists every step in order', () => {
    expect(timeOptions(30).map(formatTime).slice(0, 3)).toEqual([
      '12:00 AM',
      '12:30 AM',
      '01:00 AM',
    ])
    expect(timeOptions(30).map(formatTime)[24]).toBe('12:00 PM')
    expect(timeOptions(15)).toHaveLength(96)
  })

  it('picks a time with the mouse and puts focus back on the button', () => {
    const onChange = vi.fn()
    render(<TimeInput label="Time" value={EMPTY_TIME} onChange={onChange} />)
    openList()
    fireEvent.click(screen.getByText('02:30 PM'))
    expect(onChange).toHaveBeenCalledWith({ hour: '02', minute: '30', period: 'PM' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Choose a time' }))
  })

  it('↓ lights the chosen time, ↓ again moves on, Enter picks', () => {
    const onChange = vi.fn()
    render(<TimeInput label="Time" value={FILLED} onChange={onChange} />)
    openList()
    const list = screen.getByRole('listbox')
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(classes(screen.getByText('11:30 AM').closest('li')!)).toContain(
      'bg-bg-transparent-light',
    )
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith({ hour: '12', minute: '00', period: 'PM' })
  })

  it('Escape closes the list', () => {
    render(<TimeInput label="Time" value={FILLED} onChange={noop} />)
    openList()
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('typing: digits only, padded and kept in range on leaving, A/P for AM/PM', () => {
    const onChange = vi.fn()
    const { rerender } = render(<TimeInput label="Time" value={EMPTY_TIME} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Hour'), { target: { value: '1a4' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, hour: '14' })
    rerender(<TimeInput label="Time" value={{ ...EMPTY_TIME, hour: '14' }} onChange={onChange} />)
    fireEvent.blur(screen.getByLabelText('Hour'))
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, hour: '12' })
    rerender(<TimeInput label="Time" value={{ ...EMPTY_TIME, minute: '7' }} onChange={onChange} />)
    fireEvent.blur(screen.getByLabelText('Minute'))
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, minute: '07' })
    fireEvent.change(screen.getByLabelText('AM or PM'), { target: { value: 'p' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, minute: '7', period: 'PM' })
  })
})
