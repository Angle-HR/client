import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PersonCard } from '../person-card'

const person = {
  name: 'Jerry Demo',
  colour: 'orange' as const,
  email: 'designer@example.test',
  team: 'Design',
  timezone: 'Europe/London',
}

function hover(): void {
  fireEvent.pointerEnter(screen.getByText('chip').parentElement as HTMLElement)
  act(() => {
    vi.advanceTimersByTime(400)
  })
}

describe('PersonCard', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-19T14:03:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('opens after a pause with name, email, local time and team', () => {
    render(
      <PersonCard person={person}>
        <span>chip</span>
      </PersonCard>,
    )
    fireEvent.pointerEnter(screen.getByText('chip').parentElement as HTMLElement)
    expect(screen.queryByRole('tooltip')).toBeNull()
    act(() => {
      vi.advanceTimersByTime(400)
    })
    const card = screen.getByRole('tooltip')
    expect(card.textContent).toContain('Jerry Demo')
    expect(card.textContent).toContain('designer@example.test')
    // 24-hour, as lib/dates writes times.
    expect(card.textContent).toMatch(/14:03.*local time/i)
    expect(card.textContent).toContain('Design')
  })

  it('lists local time before team, with solid icons as in Figma', () => {
    render(
      <PersonCard person={person}>
        <span>chip</span>
      </PersonCard>,
    )
    hover()
    const card = screen.getByRole('tooltip')
    const text = card.textContent ?? ''
    expect(text.indexOf('local time')).toBeLessThan(text.indexOf('Design'))
    const icons = [...card.querySelectorAll<HTMLElement>('span[aria-hidden="true"]')]
      .map((el) => el.style.maskImage.replace(/"/g, ''))
      .filter((mask) => mask.startsWith('url('))
    expect(icons).toEqual([
      'url(/dashboard/icons/clock-solid.svg)',
      'url(/dashboard/icons/user-group-solid.svg)',
    ])
    // Figma sets both rows' main text to Body/xS (12px).
    for (const main of [screen.getByText(/^\d{1,2}:\d{2}/), screen.getByText('Design')]) {
      expect(main.className).toContain('text-body-xs')
      expect(main.className).not.toContain('text-body-s ')
    }
  })

  it('leaves out rows with no data', () => {
    render(
      <PersonCard person={{ name: 'Ann Lee', colour: 'blue' }}>
        <span>chip</span>
      </PersonCard>,
    )
    hover()
    const card = screen.getByRole('tooltip')
    expect(card.textContent).not.toContain('local time')
    expect(card.querySelector('svg line')).toBeNull()
  })

  it('stays open on the card and closes after leaving it', () => {
    render(
      <PersonCard person={person}>
        <span>chip</span>
      </PersonCard>,
    )
    hover()
    fireEvent.pointerLeave(screen.getByText('chip').parentElement as HTMLElement)
    fireEvent.pointerEnter(screen.getByRole('tooltip'))
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(screen.getByRole('tooltip')).toBeTruthy()
    fireEvent.pointerLeave(screen.getByRole('tooltip'))
    act(() => {
      vi.advanceTimersByTime(150)
    })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
