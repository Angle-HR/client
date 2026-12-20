import Link from 'next/link'

import { ChatBubbleLeftRightIcon } from '@/components/auth/icons'
import { LegalLink } from '@/components/auth/legal-link'
import { BrandLogo } from '@/components/brand/brand-logo'
import { buttonClasses } from '@/components/ui/button/button-classes'
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/lib/legal'

import type { ReactNode } from 'react'

interface LoginShellProps {
  children: ReactNode
  footer?: ReactNode
  /** Hide contact FAB (e.g. dashboard). */
  hideContact?: boolean
}

function LoginShell({ children, footer, hideContact = false }: LoginShellProps) {
  return (
    // touch-manipulation: no double-tap zoom anywhere on these pages, which a
    // tap on the background could otherwise trigger (Not in Figma). Inputs are
    // 16px on phones, so focusing one doesn't zoom either. Pinch-zoom stays:
    // iPhone browsers don't let a page turn it off, and people rely on it.
    <div className="relative flex min-h-dvh touch-manipulation flex-col bg-bg-secondary px-[24px] pb-[24px] pt-[32px] md:px-[64px]">
      {/* 44px on phones, with or without the support button, so every page's
          content starts at the same place. */}
      <header className="flex h-[44px] shrink-0 items-center justify-between md:h-auto">
        <BrandLogo />
        {!hideContact ? <ContactFab placement="header" /> : null}
      </header>

      {/* Figma Login: form container top = 200px (header 32 + content offset 168).
          Not in Figma (drawn on desktop only): on phones the content starts 96px
          under the header on every page, so headings sit at one height (172px
          down) instead of moving with how tall each page is, as centring did. */}
      <main className="flex flex-1 flex-col items-center pt-[96px] pb-[32px] md:pt-[168px] md:pb-[80px]">
        <div className="w-full max-w-[408px]">{children}</div>
      </main>

      {footer ? (
        <footer className="mx-auto w-full max-w-[408px] shrink-0 pb-[8px] pt-[16px] text-center">
          {footer}
        </footer>
      ) : null}

      {!hideContact ? <ContactFab placement="corner" /> : null}
    </div>
  )
}

/** The way to /login/help. Only one placement shows at any width. */
function ContactFab({ placement = 'corner' }: { placement?: 'corner' | 'header' }) {
  if (placement === 'header') {
    return (
      <Link
        href="/login/help"
        // Not in Figma (drawn on desktop only): on a phone a fixed corner
        // button covers the legal text, and anything else once the page
        // scrolls, so it sits at the end of the header row instead, as the
        // 32px Secondary Default Button. Its tap area reaches the row's 44px.
        className={buttonClasses({
          variant: 'secondary',
          className:
            'relative shrink-0 before:absolute before:inset-x-0 before:-inset-y-[6px] md:hidden',
        })}
      >
        <span className="truncate-cap">Contact support</span>
      </Link>
    )
  }

  return (
    <Link
      href="/login/help"
      aria-label="Contact support"
      // Figma's floating button, from 768px. Last in the page, as before, so
      // the keyboard reaches it after the form.
      className="fixed right-40 bottom-40 hidden size-[48px] shrink-0 items-center justify-center rounded-full bg-bg-secondary p-[12px] text-text-secondary shadow-sm transition-colors hover:bg-bg-primary hover:text-text-primary md:flex"
    >
      <span className="inline-flex size-24">
        <ChatBubbleLeftRightIcon />
      </span>
    </Link>
  )
}

function LoginLegalFooter() {
  return (
    <div className="flex flex-col items-center gap-[10px] text-body-xs leading-19_2 text-text-secondary">
      <p className="flex flex-wrap items-center justify-center gap-[2px]">
        <span>By signing in, you agree to our</span>
        <LegalLink href={PRIVACY_POLICY_URL}>privacy policy.</LegalLink>
      </p>
      <p className="flex flex-wrap items-center justify-center gap-[2px]">
        <span>and</span>
        <LegalLink href={TERMS_URL}>data processing agreement.</LegalLink>
      </p>
    </div>
  )
}

export { LoginShell, LoginLegalFooter, ContactFab }
