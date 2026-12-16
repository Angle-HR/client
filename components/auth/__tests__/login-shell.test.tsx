// The sign-in pages on a phone: no double-tap zoom, and the support button
// sits in the header instead of over the legal text.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { LoginLegalFooter, LoginShell } from '@/components/auth/login-shell'

afterEach(cleanup)

function renderShell(hideContact = false) {
  return render(
    <LoginShell footer={<LoginLegalFooter />} hideContact={hideContact}>
      <p>form</p>
    </LoginShell>,
  )
}

describe('LoginShell', () => {
  it('turns off double-tap zoom for the whole page', () => {
    const { container } = renderShell()
    expect(container.firstElementChild?.className).toContain('touch-manipulation')
  })

  it('puts the support button in the header on phones and in the corner from 768px', () => {
    renderShell()
    const [header, corner] = screen.getAllByRole('link', { name: 'Contact us' })
    expect(header?.closest('header')).not.toBeNull()
    expect(header?.className).toContain('md:hidden')
    expect(header?.className).not.toContain('fixed')

    // Figma's floating button, only from 768px, and still last in the page.
    expect(corner?.closest('header')).toBeNull()
    expect(corner?.className).toMatch(/(^| )hidden( |$)/)
    expect(corner?.className).toContain('md:flex')
    expect(corner?.className).toContain('fixed')
    expect(corner?.compareDocumentPosition(screen.getByRole('contentinfo'))).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    )
  })

  it('starts the content at one height on phones, whatever the page holds', () => {
    for (const hideContact of [false, true]) {
      const { container, unmount } = renderShell(hideContact)
      // The header is the support button's 44px with or without it.
      expect(container.querySelector('header')?.className).toContain('h-[44px]')
      const main = container.querySelector('main')!.className
      expect(main).toContain('pt-[96px]')
      expect(main).not.toContain('justify-center')
      // Figma's desktop offset is unchanged.
      expect(main).toContain('md:pt-[168px]')
      unmount()
    }
  })

  it('shows neither when the contact button is hidden', () => {
    renderShell(true)
    expect(screen.queryByRole('link', { name: 'Contact us' })).toBeNull()
  })
})
