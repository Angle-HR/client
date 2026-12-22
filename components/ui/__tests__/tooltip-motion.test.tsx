import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { IconButton } from '../button/icon-button'
import { TOOLTIP_DELAY_MS, TOOLTIP_TIMING, TOOLTIP_WARM_MS } from '../tooltip/tooltip-motion'

const instant = () => document.documentElement.dataset.tooltips === 'instant'
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe('tooltips from one button to the next', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function toolbar() {
    const view = render(
      <div>
        <IconButton icon={<i />} aria-label="Mail" tooltip="Mail" />
        <IconButton icon={<i />} aria-label="Star" tooltip="Star" />
        <p>Outside</p>
      </div>,
    )
    const [mail, star] = screen.getAllByRole('button')
    return { ...view, mail: mail!, star: star!, outside: screen.getByText('Outside') }
  }

  it('waits for the first, then shows the next at once, until a moment after the last', () => {
    const { mail, star, outside } = toolbar()
    fireEvent.pointerOver(mail)
    wait(TOOLTIP_DELAY_MS - 1)
    expect(instant()).toBe(false)
    wait(1)
    expect(instant()).toBe(true)
    // Across the gap between them, and on to the next.
    fireEvent.pointerOver(outside)
    wait(TOOLTIP_WARM_MS - 1)
    fireEvent.pointerOver(star)
    wait(1000)
    expect(instant()).toBe(true)
    fireEvent.pointerOver(outside)
    wait(TOOLTIP_WARM_MS)
    expect(instant()).toBe(false)
  })

  it('stays waiting when the pointer only crosses the buttons', () => {
    const { mail, star, outside } = toolbar()
    fireEvent.pointerOver(mail)
    wait(100)
    fireEvent.pointerOver(star)
    wait(100)
    fireEvent.pointerOver(outside)
    wait(1000)
    expect(instant()).toBe(false)
  })

  it('becoming instant doesn’t cut off the first one’s entrance', () => {
    expect(TOOLTIP_TIMING).toContain('in-data-[tooltips=instant]:duration-0!')
    expect(TOOLTIP_TIMING).not.toContain('transition-none')
  })

  it('leaves nothing behind once the last one is gone', () => {
    const { mail, unmount } = toolbar()
    fireEvent.pointerOver(mail)
    wait(TOOLTIP_DELAY_MS)
    unmount()
    expect(instant()).toBe(false)
  })
})
