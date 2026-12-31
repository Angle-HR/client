import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { EMPTY_TIME, formatTime, TimeInput, timeOptions, type TimeParts } from '../input/time-input'
import {
  TIME_LAYOUT,
  TIME_LIST,
  TIME_RANGE_EXAMPLE,
  TIME_SEGMENTS,
  TIME_SIZES,
  TIME_STATES,
} from '../input/time-input.figma'

const FILLED: TimeParts = { hour: '11', minute: '30', period: 'AM' }
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)
const noop = () => {}
const field = () => screen.getByRole('group', { name: 'Time' })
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
    expect(classes(screen.getByLabelText('Hour'))).toContain(`${TIME_LAYOUT.text.utility}`)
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

  it(`the list: a Floating Input with its scrollbar and no fade, ${TIME_LIST.height.down}px tall, 24px Selected rows 2px apart, a check on the chosen time`, () => {
    const { container } = render(<TimeInput label="Time" value={FILLED} onChange={noop} />)
    openList()
    const list = screen.getByRole('listbox')
    const panel = list.closest('[data-floating-panel]')!
    for (const name of [
      'rounded-t-lg-10',
      'rounded-b-lg-12',
      'bg-bg-light',
      'shadow-slots-small',
      'outline-border-transparent-medium',
      'pt-[1px]',
      'pb-[5px]',
    ])
      expect(classes(panel)).toContain(name)
    // The panel's height includes its 1px and 5px padding.
    expect(list).toHaveStyle({ maxHeight: `${TIME_LIST.height.down - 6}px` })
    expect(container.querySelector('[data-scrollbar]')).not.toBeNull()
    // jsdom has no layout: fake a list with more below, which would fade.
    Object.defineProperty(list, 'scrollHeight', { configurable: true, value: 1200 })
    Object.defineProperty(list, 'clientHeight', { configurable: true, value: 134 })
    act(() => {
      list.dispatchEvent(new Event('scroll'))
    })
    expect(container.querySelector('[data-slots-fade]')).toBeNull()
    const section = list.querySelector('[role="group"]')!
    expect(classes(section)).toContain(`pt-[${TIME_LIST.sectionPaddingTop}px]`)
    expect(classes(section.querySelector('ul')!)).toContain(`gap-[${TIME_LIST.rowGap}px]`)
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

  it(`below the field it hangs ${TIME_LIST.offset.down}px down; above it, ${TIME_LIST.offset.up}px up and ${TIME_LIST.height.up}px tall`, () => {
    const { unmount } = render(
      <TimeInput label="Time" value={FILLED} onChange={noop} listPosition="down" />,
    )
    openList()
    let wrapper = screen.getByRole('listbox').closest<HTMLElement>('[data-placement]')!
    expect(wrapper.dataset.placement).toBe('down left')
    // jsdom puts the field at 0,0.
    expect(wrapper.style.top).toBe(`${TIME_LIST.offset.down}px`)
    unmount()
    render(<TimeInput label="Time" value={FILLED} onChange={noop} listPosition="up" />)
    openList()
    const list = screen.getByRole('listbox')
    wrapper = list.closest<HTMLElement>('[data-placement]')!
    expect(wrapper.dataset.placement).toBe('up left')
    expect(wrapper.style.bottom).toBe(`${TIME_LIST.offset.up}px`)
    expect(list).toHaveStyle({ maxHeight: `${TIME_LIST.height.up - 6}px` })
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

  it('typing an hour goes to it, with or without its 0, and Enter picks', () => {
    const onChange = vi.fn()
    render(<TimeInput label="Time" value={FILLED} onChange={onChange} />)
    openList()
    const list = screen.getByRole('listbox')
    fireEvent.keyDown(list, { key: '2' })
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith({ hour: '02', minute: '00', period: 'PM' })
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

  it("each part keeps its width as you type: it's sized by everything it can hold", () => {
    const sizers = () =>
      ['Hour', 'Minute', 'AM or PM'].map((name) =>
        [...screen.getByLabelText(name).parentElement!.querySelectorAll('[data-time-sizer]')].map(
          (el) => el.textContent,
        ),
      )
    const { rerender } = render(<TimeInput label="Time" value={EMPTY_TIME} onChange={noop} />)
    const empty = sizers()
    expect(empty[0]).toContain('00')
    expect(empty[0]).toContain('44')
    expect(empty[0]).toHaveLength(10)
    expect(empty[2]).toEqual(['AM', 'PM'])
    rerender(
      <TimeInput label="Time" value={{ hour: '10', minute: '3', period: 'PM' }} onChange={noop} />,
    )
    expect(sizers()).toEqual(empty)
    // The copies share one cell, so the cell is as wide as the widest.
    for (const el of document.querySelectorAll('[data-time-sizer]'))
      expect(classes(el)).toContain('[grid-area:1/1]')
  })

  it('typing: digits only, kept in range as typed, padded on leaving, A/P for AM/PM', () => {
    const onChange = vi.fn()
    const { rerender } = render(<TimeInput label="Time" value={EMPTY_TIME} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Hour'), { target: { value: '1a4' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, hour: '12' })
    fireEvent.change(screen.getByLabelText('Minute'), { target: { value: '99' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, minute: '59' })
    fireEvent.change(screen.getByLabelText('Hour'), { target: { value: '00' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, hour: '01' })
    // One digit waits for the next.
    fireEvent.change(screen.getByLabelText('Hour'), { target: { value: '1' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, hour: '1' })
    rerender(<TimeInput label="Time" value={{ ...EMPTY_TIME, hour: '4' }} onChange={onChange} />)
    fireEvent.blur(screen.getByLabelText('Hour'))
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, hour: '04' })
    rerender(<TimeInput label="Time" value={{ ...EMPTY_TIME, minute: '7' }} onChange={onChange} />)
    fireEvent.blur(screen.getByLabelText('Minute'))
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, minute: '07' })
    fireEvent.change(screen.getByLabelText('AM or PM'), { target: { value: 'p' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_TIME, minute: '7', period: 'PM' })
  })
})

describe('TimeInput without the button (Figma 12289:174516)', () => {
  const compact = { size: 'sm', withButton: false, hideLabel: true } as const
  const fieldButton = () => screen.getByRole('button', { name: /^From/ })

  it(`the ${TIME_SIZES.sm.height}px field: ${TIME_SIZES.sm.radius}px corners, Body S, ⋅ between every part, ${TIME_SIZES.sm.separatorWidth}px separators, no clock`, () => {
    const { container } = render(
      <TimeInput label="From" value={FILLED} onChange={noop} {...compact} />,
    )
    const c = classes(fieldButton())
    expect(c).toContain(`h-[${TIME_SIZES.sm.height}px]`)
    expect(c).toContain(`rounded-sm-${TIME_SIZES.sm.radius}`)
    expect(c).toContain(`pl-[${TIME_SIZES.sm.paddingLeft - 1}px]`)
    // The same room after AM as before the hour (30 Dec).
    expect(c).toContain(`pr-[${TIME_RANGE_EXAMPLE.paddingRight - 1}px]!`)
    expect(c).toContain(`bg-${TIME_STATES.filled.bg}`)
    expect(c).toContain(`border-${TIME_STATES.filled.border}`)
    expect(screen.queryByRole('button', { name: 'Choose a time' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    const separators = [...container.querySelectorAll('[aria-hidden="true"]')].filter((el) =>
      [':', '⋅'].includes(el.textContent ?? ''),
    )
    expect(separators.map((el) => el.textContent)).toEqual([TIME_SIZES.sm.colon, '⋅'])
    for (const el of separators) {
      expect(classes(el)).toContain(`w-[${TIME_SIZES.sm.separatorWidth}px]`)
      // Figma's 13px at every width: no inputs, so no 16px for iOS.
      expect(classes(el)).toContain(TIME_SIZES.sm.text)
      expect(classes(el)).not.toContain('text-[1rem]')
    }
  })

  it('is one button named by the label and the time; the label is hidden but kept', () => {
    render(<TimeInput label="From" value={FILLED} onChange={noop} {...compact} />)
    expect(fieldButton().getAttribute('aria-haspopup')).toBe('listbox')
    expect(fieldButton().getAttribute('aria-expanded')).toBe('false')
    expect(fieldButton()).toHaveAccessibleName('From 11:30 AM')
    expect(classes(screen.getByText('From'))).toContain('sr-only')
  })

  it('clicking the field opens the list; picking a time puts focus back on it', () => {
    const onChange = vi.fn()
    render(<TimeInput label="From" value={FILLED} onChange={onChange} {...compact} />)
    fireEvent.click(fieldButton())
    expect(fieldButton().getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByText('02:30 PM'))
    expect(onChange).toHaveBeenCalledWith({ hour: '02', minute: '30', period: 'PM' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(fieldButton())
  })

  it('the list is never narrower than a time and its check, so an 88px field shows both (29 Dec)', () => {
    // An 88px field, 25px tall, in a 1000 × 800 window.
    const rect = Element.prototype.getBoundingClientRect
    const root = document.documentElement
    Element.prototype.getBoundingClientRect = () =>
      ({
        top: 100,
        bottom: 125,
        left: 50,
        right: 138,
        width: 88,
        height: 25,
        x: 50,
        y: 100,
      }) as DOMRect
    Object.defineProperty(root, 'clientWidth', { configurable: true, value: 1000 })
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: 800 })
    try {
      render(<TimeInput label="From" value={FILLED} onChange={noop} {...compact} />)
      fireEvent.click(fieldButton())
      const pinned = screen.getByRole('listbox').closest<HTMLElement>('[data-placement]')!
      expect(88).toBeLessThan(TIME_LIST.checkFitsFrom)
      expect(pinned.style.width).toBe(`${TIME_LIST.checkFitsFrom}px`)
      expect(pinned.style.left).toBe('50px')
      const chosen = screen.getByRole('option', { name: '11:30 AM' })
      expect(chosen.getAttribute('aria-selected')).toBe('true')
      expect(classes(chosen)).not.toContain('[&>[data-list-item-trailing]]:hidden')
    } finally {
      Element.prototype.getBoundingClientRect = rect
      Object.defineProperty(root, 'clientWidth', { configurable: true, value: 0 })
      Object.defineProperty(root, 'clientHeight', { configurable: true, value: 0 })
    }
  })

  it('the list fills the field, even when the field outgrows its box (16px text on phones)', () => {
    // A field 134.84px wide inside a 128px box, as on a phone.
    const rect = Element.prototype.getBoundingClientRect
    const root = document.documentElement
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const width = this.getAttribute('role') === 'group' ? 134.84 : 128
      return {
        top: 100,
        bottom: 132,
        left: 50,
        right: 50 + width,
        width,
        height: 32,
        x: 50,
        y: 100,
      } as DOMRect
    }
    Object.defineProperty(root, 'clientWidth', { configurable: true, value: 390 })
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: 844 })
    try {
      render(<TimeInput label="Time" value={FILLED} onChange={noop} listPosition="down" />)
      fireEvent.click(screen.getByRole('button', { name: 'Choose a time' }))
      const pinned = screen.getByRole('listbox').closest<HTMLElement>('[data-placement]')!
      expect(pinned.style.width).toBe('134.84px')
      expect(pinned.style.left).toBe('50px')
      // Wide enough for the check.
      expect(classes(screen.getByRole('option', { name: '11:30 AM' }))).not.toContain(
        '[&>[data-list-item-trailing]]:hidden',
      )
    } finally {
      Element.prototype.getBoundingClientRect = rect
      Object.defineProperty(root, 'clientWidth', { configurable: true, value: 0 })
      Object.defineProperty(root, 'clientHeight', { configurable: true, value: 0 })
    }
  })

  it('↓ on the field opens the list too', () => {
    render(<TimeInput label="From" value={FILLED} onChange={noop} {...compact} />)
    fireEvent.keyDown(fieldButton(), { key: 'ArrowDown' })
    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('an empty time shows 00 ⋅ 00 ⋅ AM in the placeholder colour', () => {
    render(<TimeInput label="From" value={EMPTY_TIME} onChange={noop} {...compact} />)
    expect(fieldButton()).toHaveAccessibleName('From No time set')
    const shown = [...fieldButton().querySelectorAll('[data-time-part]')]
    expect(shown.map((el) => el.textContent)).toEqual(['00', '00', 'AM'])
    for (const el of shown) expect(classes(el)).toContain('text-text-input-placeholder')
  })

  it('its parts hug their text, as in Figma (nothing is typed, so nothing moves as you type)', () => {
    render(<TimeInput label="From" value={FILLED} onChange={noop} {...compact} />)
    expect(fieldButton().querySelector('[data-time-sizer]')).toBeNull()
    const shown = [...fieldButton().querySelectorAll('[data-time-part]')]
    expect(shown.map((el) => el.textContent)).toEqual(['11', '30', 'AM'])
    for (const el of shown) {
      expect(classes(el)).toContain('text-text-input-filled')
      expect(classes(el)).toContain(TIME_SIZES.sm.text)
      expect(classes(el)).not.toContain('text-[1rem]')
    }
  })

  it('size sm with the button: the 24px clock, as the Date input at 25px', () => {
    render(<TimeInput label="From" value={FILLED} onChange={noop} size="sm" />)
    expect(classes(screen.getByRole('button', { name: 'Choose a time' }))).toContain('h-[24px]')
    expect(classes(screen.getByRole('group', { name: 'From' }))).toContain('h-[25px]')
  })
})
