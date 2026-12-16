// The legal text under the sign-in and sign-up forms links to the live site's
// pages, so staging and local builds don't send people to their own copies.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { LoginLegalFooter } from '@/components/auth/login-shell'
import { CredentialsFooter } from '@/components/auth/steps/step-credentials'
import { InviteAcceptFooter } from '@/components/auth/steps/step-invite-accept'
import { VerifyFooter } from '@/components/auth/steps/step-verify'
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/lib/legal'

afterEach(cleanup)

const FOOTERS = [
  ['sign-in', <LoginLegalFooter key="a" />, true],
  ['sign-up', <CredentialsFooter key="b" />, true],
  ['invite', <InviteAcceptFooter key="c" companyName="Acme" />, true],
  ['email code', <VerifyFooter key="d" />, false],
] as const

describe('legal links', () => {
  it('point at the live site', () => {
    expect(PRIVACY_POLICY_URL).toBe('https://tryopenhr.com/privacy-policy')
    expect(TERMS_URL).toBe('https://tryopenhr.com/terms')
  })

  for (const [page, footer, hasTerms] of FOOTERS) {
    it(`on the ${page} page open the live pages in a new tab`, () => {
      render(footer)
      const links = screen.getAllByRole('link')
      expect(links.length).toBe(hasTerms ? 2 : 1)
      expect(links[0]).toHaveAttribute('href', PRIVACY_POLICY_URL)
      if (hasTerms) expect(links[1]).toHaveAttribute('href', TERMS_URL)
      for (const link of links) {
        expect(link).toHaveAttribute('target', '_blank')
        expect(link).toHaveAttribute('rel', 'noopener')
      }
    })
  }
})
