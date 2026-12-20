import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BoardDropOverlay } from '../board-drag'

// jsdom does no layout: the veil is given a box, and the label a height.
function layout(veil: { top: number; bottom: number }, labelHeight = 24) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const { top, bottom } = veil
    return {
      top,
      bottom,
      height: bottom - top,
      left: 0,
      right: 318,
      width: 318,
      x: 0,
      y: top,
      toJSON: () => ({}),
    } as DOMRect
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(labelHeight)
}

afterEach(() => {
  vi.restoreAllMocks()
})

const offset = () => document.querySelector<HTMLElement>('[data-board-drop-label]')!.style.transform

describe('Drop label in a long column', () => {
  it('without a band, sticks inside the board’s own scroller as before', () => {
    render(<BoardDropOverlay label="Board ordered by date created" />)
    expect(screen.getByText('Board ordered by date created').className).toContain('sticky')
  })

  it('a short column on screen: the label is in its middle, as in Figma', () => {
    layout({ top: 200, bottom: 400 })
    render(
      <BoardDropOverlay label="Ordered by date applied" band={() => ({ top: 150, bottom: 800 })} />,
    )
    // (200 + 400) / 2 − 200 − 12
    expect(offset()).toBe('translateY(88px)')
  })

  it('a long column: the label is in the middle of the part on screen, under the titles', () => {
    layout({ top: 100, bottom: 3000 })
    render(
      <BoardDropOverlay label="Ordered by date applied" band={() => ({ top: 260, bottom: 860 })} />,
    )
    // (260 + 860) / 2 − 100 − 12
    expect(offset()).toBe('translateY(448px)')
    expect(screen.getByText('Ordered by date applied').className).not.toContain('sticky')
  })

  it('follows the page as it scrolls', () => {
    let top = 100
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ top, bottom: top + 2900, height: 2900 }) as DOMRect,
    )
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(24)
    render(
      <BoardDropOverlay label="Ordered by date applied" band={() => ({ top: 260, bottom: 860 })} />,
    )
    top = -900
    fireEvent.scroll(document)
    // (260 + 860) / 2 + 900 − 12
    expect(offset()).toBe('translateY(1448px)')
  })

  it('never leaves the column', () => {
    layout({ top: 700, bottom: 900 })
    render(
      <BoardDropOverlay label="Ordered by date applied" band={() => ({ top: 0, bottom: 760 })} />,
    )
    // The middle of 700–760 is 730, so 18px down: inside 0 to 200 − 24.
    expect(offset()).toBe('translateY(18px)')
  })
})
