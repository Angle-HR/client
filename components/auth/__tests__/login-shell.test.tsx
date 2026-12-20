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
    const [header, corner] = screen.getAllByRole('link', { name: 'Contact support' })
    expect(header?.closest('header')).not.toBeNull()
    expect(header?.className).toContain('md:hidden')
    expect(header?.className).not.toContain('fixed')
    // On phones a labelled button, not an icon (Not in Figma): the 32px
    // Secondary Default Button, its tap area reaching the 44px row.
    expect(header).toHaveTextContent('Contact support')
    expect(header?.querySelector('svg')).toBeNull()
    expect(header?.className.split(' ')).toEqual(
      expect.arrayContaining([
        'h-[32px]',
        'bg-bg-btn-default-sec-rest',
        'text-text-btn-default-secondary',
        'before:-inset-y-[6px]',
      ]),
    )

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
      // The header is 44px with or without the support button.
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
    expect(screen.queryByRole('link', { name: /Contact/ })).toBeNull()
  })
})
