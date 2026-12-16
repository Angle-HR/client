// While verification runs, the sidebar's status button shows a turning spinner.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DashboardSidebar } from '@/components/dashboard/dashboard-sidebar'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard',
}))

afterEach(cleanup)

function renderSidebar(verification: 'pending' | 'verified') {
  render(
    <DashboardSidebar
      workspaceName="Acme"
      collapsed={false}
      verification={verification}
      onToggleCollapsed={vi.fn()}
      onSignOut={vi.fn()}
    />,
  )
}

describe('DashboardSidebar verification button', () => {
  it('shows a simple turning ring while verification is in progress', () => {
    renderSidebar('pending')
    const button = screen.getByRole('button', { name: 'Verification in progress' })
    const spinner = button.querySelector('svg[data-spinner]')!
    // Slower than Tailwind's 1s animate-spin.
    expect(spinner.getAttribute('class')).toContain('animate-spin-slow')
    expect(spinner.getAttribute('class')).toContain('size-[14px]')
    // A faint track and a quarter arc in the button's text colour.
    const circles = spinner.querySelectorAll('circle')
    expect(circles).toHaveLength(2)
    const [track, arc] = [circles[0]!, circles[1]!]
    expect(track.getAttribute('class')).toBe('stroke-border-transparent-medium')
    expect(arc.getAttribute('stroke')).toBe('currentColor')
    expect(arc.getAttribute('stroke-dasharray')).toBe('25 100')
    expect(arc.getAttribute('stroke-linecap')).toBe('round')
    // No dots left from Figma's dual spinner, nor the old eight-dot one.
    expect(spinner.querySelectorAll('path')).toHaveLength(0)
    expect(button.querySelector('[style*="spinner-solid"]')).toBeNull()
  })

  it('opens the "Verification in progress" dialog over the page, and closes it', () => {
    renderSidebar('pending')
    const button = screen.getByRole('button', { name: 'Verification in progress' })
    expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(button)
    const dialog = screen.getByRole('dialog', { name: 'Verification in progress' })
    expect(dialog).toHaveAccessibleDescription(
      "We're reviewing your details and will follow up shortly.",
    )

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is replaced by Send us feedback once verified', () => {
    renderSidebar('verified')
    expect(screen.queryByRole('button', { name: 'Verification in progress' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Send us feedback' })).toBeInTheDocument()
  })
})
