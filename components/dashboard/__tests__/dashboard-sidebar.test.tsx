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
  it('shows Figma’s two-tone dual spinner, turning, while verification is in progress', () => {
    renderSidebar('pending')
    const button = screen.getByRole('button', { name: 'Verification in progress' })
    const spinner = button.querySelector('svg[data-spinner]')!
    expect(spinner.getAttribute('class')).toContain('animate-spin')
    expect(spinner.getAttribute('class')).toContain('size-[14px]')
    // Seven dots in the button's text colour, three in text/Tetiary.
    expect(spinner.querySelectorAll('g[fill="currentColor"] path')).toHaveLength(7)
    expect(spinner.querySelectorAll('g.fill-text-tertiary path')).toHaveLength(3)
    // Not the old eight-dot spinner.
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
