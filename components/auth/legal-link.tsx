import type { ReactNode } from 'react'

interface LegalLinkProps {
  /** PRIVACY_POLICY_URL or TERMS_URL from lib/legal. */
  href: string
  children: ReactNode
}

/**
 * A link to the live privacy policy or terms, in the legal text under the
 * sign-in and sign-up forms. Not in Figma: it opens in a new tab, so leaving
 * for the live site doesn't lose what's been typed in the form.
 */
function LegalLink({ href, children }: LegalLinkProps) {
  return (
    <a href={href} target="_blank" rel="noopener" className="text-text-primary hover:underline">
      {children}
    </a>
  )
}

export { LegalLink }
