// The sign-up and onboarding pages on a phone match the sign-in pages: no
// double-tap zoom, the support button in the header, and the heading at one
// height. Desktop stays as Figma draws it, with no support button.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AuthShell } from '@/components/auth/auth-shell'
import { CredentialsFooter } from '@/components/auth/steps/step-credentials'

afterEach(cleanup)

function renderShell() {
  return render(
    <AuthShell footer={<CredentialsFooter />}>
      <h1>Welcome to Open HR</h1>
    </AuthShell>,
  )
}

describe('AuthShell', () => {
  it('turns off double-tap zoom for the whole page', () => {
    const { container } = renderShell()
    expect(container.firstElementChild?.className).toContain('touch-manipulation')
  })

  it('puts the support button in the header on phones only', () => {
    renderShell()
    const links = screen.getAllByRole('link', { name: 'Contact support' })
    expect(links).toHaveLength(1)
    expect(links[0]?.closest('header')).not.toBeNull()
    expect(links[0]?.getAttribute('href')).toBe('/login/help')
    expect(links[0]?.className).toContain('md:hidden')
    expect(links[0]?.className).not.toContain('fixed')
    // A labelled button, as on the sign-in pages.
    expect(links[0]).toHaveTextContent('Contact support')
    expect(links[0]?.className).toContain('h-[32px]')
  })

  it('starts the content where the sign-in pages do on phones, and keeps Figma’s desktop', () => {
    const { container } = renderShell()
    // 44px, as on the sign-in pages.
    expect(container.querySelector('header')?.className).toContain('h-[44px]')
    const main = container.querySelector('main')!.className.split(' ')
    expect(main).toContain('pt-[96px]')
    expect(main).toContain('pb-[32px]')
    expect(main).not.toContain('justify-center')
    // Tablets still centre it; Figma's desktop offset is unchanged.
    expect(main).toContain('md:justify-center')
    expect(main).toContain('lg:justify-start')
    expect(main).toContain('lg:pt-[168px]')
  })

  it('keeps the loading screen as it was, with no support button', () => {
    render(
      <AuthShell variant="centered">
        <p>Loading</p>
      </AuthShell>,
    )
    expect(screen.queryByRole('link', { name: /Contact/ })).toBeNull()
  })
})
