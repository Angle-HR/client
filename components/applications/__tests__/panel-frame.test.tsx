import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { PanelFrame } from '../panel-frame'

const frame = (open: boolean, who = 'Anna') => (
  <PanelFrame open={open} onClose={vi.fn()}>
    <p key={who}>{who}</p>
  </PanelFrame>
)

describe('the candidate panel’s frame', () => {
  it('slides in, and only fades with reduced motion', () => {
    render(frame(true))
    const panel = screen.getByText('Anna').parentElement!
    expect(panel).toHaveClass(
      'motion-safe:starting:[translate:100%]',
      'motion-reduce:starting:opacity-0',
      'duration-300',
    )
    // At rest it isn't moved, or `fixed` parts inside would be tied to it.
    expect(panel).not.toHaveClass('motion-safe:[translate:100%]')
    expect(panel).not.toHaveAttribute('inert')
  })

  it('lets go of the page as soon as it starts to leave', () => {
    const { rerender, container } = render(frame(true))
    rerender(frame(false))
    const panel = screen.getByText('Anna').parentElement!
    expect(panel).toHaveAttribute('inert')
    expect(panel).toHaveClass('motion-safe:[translate:100%]', 'duration-200')
    expect(container.firstElementChild).toHaveClass('pointer-events-none', 'opacity-0')
  })

  it('fills the window in full view, on the same element so its edge can move', () => {
    const { rerender } = render(frame(true))
    const panel = screen.getByText('Anna').parentElement!
    expect(panel).toHaveClass('w-[min(910px,100%)]')
    rerender(
      <PanelFrame open full onClose={vi.fn()}>
        <p key="Anna">Anna</p>
      </PanelFrame>,
    )
    expect(screen.getByText('Anna').parentElement).toBe(panel)
    expect(panel).toHaveClass('w-full')
    expect(panel).not.toHaveClass('w-[min(910px,100%)]')
  })

  it('stays the same element from one candidate to the next, so nothing slides again', () => {
    const { rerender } = render(frame(true))
    const panel = screen.getByText('Anna').parentElement
    rerender(frame(true, 'Ben'))
    expect(screen.getByText('Ben').parentElement).toBe(panel)
  })
})
