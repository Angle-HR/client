import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Floating, type AnchorRect } from '@/components/jobs/floating'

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
