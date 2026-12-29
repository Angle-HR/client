import { AppPreviewPanel } from '@/components/auth/app-preview-panel'
import { ContactFab } from '@/components/auth/login-shell'
import { BrandLogo } from '@/components/brand/brand-logo'

import type { ReactNode } from 'react'

interface AuthShellProps {
  children: ReactNode
  footer?: ReactNode
  /** Full-bleed centered loading state (no split panel). */
  variant?: 'split' | 'centered'
  /** Name shown in the workspace preview; blank until the user types one. */
  previewName?: string
}

// Auth chrome from Figma desktop frames (1440):
// - Left form column ≈ 726/1440 (50.42%)
// - Right panel column ≈ 714/1440 (49.58%), with 14px inset on top/right/bottom
// Both columns scale with the viewport — no max-width cap.
function AuthShell({ children, footer, variant = 'split', previewName }: AuthShellProps) {
  if (variant === 'centered') {
    return (
      // As much under the content as the header takes above it (32px and the
      // 24px logo), so it sits in the exact middle of the page, as in Figma.
      <div className="flex min-h-dvh flex-col bg-bg-secondary px-[24px] pt-[32px] pb-[56px]">
        <header className="flex h-[24px] shrink-0 items-center justify-center">
          <BrandLogo />
        </header>
        <main className="flex flex-1 flex-col items-center justify-center">{children}</main>
      </div>
    )
  }

  return (
    // touch-manipulation: no double-tap zoom, as on the sign-in pages (Not in
    // Figma). Pinch zoom stays.
    <div className="flex min-h-dvh w-full touch-manipulation bg-bg-secondary">
      <div className="flex min-h-dvh min-w-0 w-full flex-col px-[24px] pb-[24px] pt-[32px] md:px-[64px] lg:w-[calc(726/1440*100%)]">
        {/* Not in Figma (drawn on desktop only, with no support button): on
            phones the header matches the sign-in pages' (LoginShell), 44px
            tall with the support button at its end. */}
        <header className="flex h-[44px] shrink-0 items-center justify-between md:h-auto">
          <BrandLogo />
          <ContactFab placement="header" />
        </header>

        {/* Not in Figma: on phones the content starts 96px under the header,
            as on the sign-in pages, so every heading sits 172px down instead
            of moving with how tall each page is. Tablets still centre it. */}
        <main className="flex flex-1 flex-col pt-[96px] pb-[32px] md:justify-center md:py-[48px] lg:justify-start lg:pt-[168px] lg:pb-[80px]">
          <div className="w-full max-w-[408px]">{children}</div>
        </main>

        {footer ? (
          <footer className="mt-auto w-full max-w-[408px] shrink-0 pb-[8px] pt-[24px] lg:pb-[40px]">
            {footer}
          </footer>
        ) : null}
      </div>

      <div className="hidden min-h-dvh lg:block lg:w-[calc(714/1440*100%)] lg:shrink-0 lg:p-[14px] lg:pl-0">
        <aside aria-hidden="true" className="h-full w-full">
          <AppPreviewPanel workspaceName={previewName} />
        </aside>
      </div>
    </div>
  )
}

export { AuthShell }
