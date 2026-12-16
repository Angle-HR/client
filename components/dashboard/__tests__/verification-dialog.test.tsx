// Figma's "Verification in progress" dialog (6138:44126).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { VerificationDialog } from '@/components/dashboard/verification-dialog'

afterEach(cleanup)

describe('VerificationDialog', () => {
  it('renders nothing while closed', () => {
    render(<VerificationDialog open={false} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is Figma’s 584 × 362 card on bg/primary, content in a centred 291px column', () => {
    render(<VerificationDialog open onClose={vi.fn()} />)
    const dialog = screen.getByRole('dialog', { name: 'Verification in progress' })
    for (const cls of [
      'w-[584px]',
      'h-[362px]',
      'rounded-lg-12',
      'bg-bg-primary',
      'items-center',
      'justify-center',
    ]) {
      expect(dialog.className).toContain(cls)
    }
    // No title bar and no inner white card, unlike the Modal.
    expect(dialog.querySelector('.bg-bg-secondary')).toBeNull()

    const column = screen.getByRole('heading', { name: 'Verification in progress' }).parentElement!
    expect(column.className).toContain('w-[291px]')
    expect(column.className).toContain('gap-[16px]')

    expect(screen.getByRole('heading').className).toContain('text-body-m')
    expect(screen.getByRole('heading').className).toContain('font-semibold')
    const note = screen.getByText("We're reviewing your details and will follow up shortly.")
    expect(note.className).toContain('text-body-s')
    expect(note.className).toContain('text-text-secondary')
  })

  it('draws the loader in its outlined square, and the loader turns', () => {
    render(<VerificationDialog open onClose={vi.fn()} />)
    const rect = screen.getByRole('dialog').querySelector('rect')!
    expect(rect.getAttribute('width')).toBe('29.59')
    expect(rect.getAttribute('rx')).toBe('6')
    expect(rect.getAttribute('stroke-width')).toBe('0.5')
    // Figma's dashes: 1.4px on, 1.4px off.
    expect(rect.getAttribute('stroke-dasharray')).toBe('1.4 1.4')
    const spinner = screen.getByRole('dialog').querySelector('[data-spinner]')!
    expect(spinner.getAttribute('class')).toContain('animate-spin-slow')
    // Figma's dual spinner, not the sidebar's ring: seven dots and three dim ones.
    expect(spinner.querySelectorAll('g[fill="currentColor"] path')).toHaveLength(7)
    expect(spinner.querySelectorAll('g.fill-text-tertiary path')).toHaveLength(3)
  })

  it('closes from the close button, Escape and the scrim', () => {
    const onClose = vi.fn()
    render(<VerificationDialog open onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(document.querySelector('div[aria-hidden="true"].fixed')!)
    expect(onClose).toHaveBeenCalledTimes(3)
  })
})
