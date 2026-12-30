import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Floating, underOrOver, type AnchorRect } from '@/components/jobs/floating'

const BUTTON: AnchorRect = { top: 100, left: 300, right: 324, bottom: 124 }
const POINT: AnchorRect = { top: 100, left: 300, right: 300, bottom: 100 }

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function open(anchor: AnchorRect, entrance?: 'grow' | 'fade') {
  render(
    <Floating
      anchor={anchor}
      place={() => ({ top: 128, left: 200 })}
      onClose={() => {}}
      entrance={entrance}
    >
      <p>menu</p>
    </Floating>,
  )
  return screen.getByText('menu').parentElement!
}

const matches = Element.prototype.matches

/** Whether focus shows (`:focus-visible`), as it does after a key. */
function focusShows(shows: boolean) {
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
    return selector === ':focus-visible' ? shows : matches.call(this, selector)
  })
}

describe('how a floating menu comes in', () => {
  it('grows out of its trigger, and has no scale left at rest', () => {
    focusShows(false)
    const panel = open(BUTTON)
    expect(panel).toHaveClass(
      'transition-[opacity,scale]',
      'duration-150',
      'ease-out-strong',
      'starting:opacity-0',
      'motion-safe:starting:scale-[0.97]',
    )
    expect(panel.className).not.toMatch(/(^|\s)scale-/)
    // jsdom has no layout: the panel is 0 × 0, so its nearest point is its corner.
    expect(panel.style.transformOrigin).toBe('0px 0px')
  })

  it('only fades when a side list is measured from it', () => {
    focusShows(false)
    const panel = open(BUTTON, 'fade')
    expect(panel).toHaveClass('transition-opacity', 'starting:opacity-0')
    expect(panel.className).not.toContain('scale')
  })

  it('is there at once from the keyboard, and on a right-click', () => {
    focusShows(true)
    expect(open(BUTTON).className).not.toMatch(/transition|starting/)
    cleanup()
    focusShows(false)
    expect(open(POINT).className).not.toMatch(/transition|starting/)
  })
})

describe('where a floating menu goes', () => {
  const size = { width: 168, height: 300 }
  const at = (top: number): AnchorRect => ({ top, left: 300, right: 324, bottom: top + 24 })
  const place = (top: number) => underOrOver(at(top), size, { gap: 2 })

  it('under its trigger while there is room, above it when there is not', () => {
    vi.stubGlobal('innerHeight', 800)
    // 100 + 24 + 2; the last row that fits ends 8px off the window's edge.
    expect(place(100)).toEqual({ top: 126, left: 300 })
    expect(place(466)).toEqual({ top: 492, left: 300 })
    expect(place(467)).toEqual({ top: 165, left: 300, above: true })
    vi.unstubAllGlobals()
  })

  it('inside a window too short for either', () => {
    vi.stubGlobal('innerHeight', 400)
    expect(place(200)).toEqual({ top: 92, left: 300 })
    vi.stubGlobal('innerHeight', 200)
    expect(place(100)).toEqual({ top: 8, left: 300 })
    vi.unstubAllGlobals()
  })

  it('above, it holds its bottom edge, so a shorter list stays by its trigger', () => {
    vi.stubGlobal('innerHeight', 800)
    render(
      <Floating
        anchor={at(700)}
        place={() => ({ top: 398, left: 200, above: true })}
        onClose={() => {}}
      >
        <p>menu</p>
      </Floating>,
    )
    const panel = screen.getByText('menu').parentElement!
    // jsdom measures it 0 tall, so its bottom edge is its top.
    expect(panel.style.bottom).toBe('402px')
    expect(panel.style.top).toBe('')
    vi.unstubAllGlobals()
  })
})
