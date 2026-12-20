// Contact support opens Figma's Support pop-up (6132:38843); Send hands the
// message to the person's email app, since there's no support API yet.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DashboardErrorState } from '../dashboard-states'

// jsdom won't let a test replace window.location, so the mail link stays a
// hash (which jsdom can follow) and the spy shows what went into it.
// lib/__tests__/feedback.test.ts covers the link itself.
const buildFeedbackMailto = vi.hoisted(() => vi.fn(() => '#mail'))
vi.mock('@/lib/feedback', () => ({ buildFeedbackMailto }))

afterEach(() => {
  cleanup()
  buildFeedbackMailto.mockClear()
  window.location.hash = ''
})

function openSupport() {
  render(<DashboardErrorState kind="unknown" />)
  const trigger = screen.getByRole('button', { name: 'Contact support.' })
  expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
  fireEvent.click(trigger)
  return screen.getByRole('dialog', { name: 'Support' })
}

describe('Support pop-up', () => {
  it('opens from Contact support, 584px wide, with the box focused', () => {
    const dialog = openSupport()
    expect(dialog.className).toContain('w-[584px]')
    const box = screen.getByRole('textbox', { name: 'How can we help?' })
    expect(document.activeElement).toBe(box)
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
    expect(dialog.querySelector('[style*="chat-bubble-left-right-solid"]')).not.toBeNull()
  })

  it('keeps Send off until something is typed', () => {
    openSupport()
    const send = screen.getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: 'How can we help?' }), {
      target: { value: '   ' },
    })
    expect(send).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: 'How can we help?' }), {
      target: { value: 'I can’t see my jobs' },
    })
    expect(send).toBeEnabled()
  })

  it('sends the message to support by email, then closes', () => {
    openSupport()
    fireEvent.change(screen.getByRole('textbox', { name: 'How can we help?' }), {
      target: { value: 'I can’t see my jobs' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(buildFeedbackMailto).toHaveBeenCalledExactlyOnceWith({
      subject: 'Open HR support',
      message: 'I can’t see my jobs',
    })
    expect(window.location.hash).toBe('#mail')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes on Back and keeps what was typed for next time', () => {
    openSupport()
    fireEvent.change(screen.getByRole('textbox', { name: 'How can we help?' }), {
      target: { value: 'Draft' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(buildFeedbackMailto).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Contact support.' }))
    expect(screen.getByRole('textbox', { name: 'How can we help?' })).toHaveValue('Draft')
  })

  it('closes on Escape', () => {
    openSupport()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is not offered when the problem is the connection', () => {
    render(<DashboardErrorState kind="connection" />)
    expect(screen.queryByRole('button', { name: 'Contact support.' })).toBeNull()
  })
})
