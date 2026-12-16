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
    expect(
      screen.getByRole('dialog').querySelector('[data-spinner]')?.getAttribute('class'),
    ).toContain('animate-spin')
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
