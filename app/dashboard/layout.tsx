'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { DashboardSidebar } from '@/components/dashboard/dashboard-sidebar'
import { BannerLarge, Toaster } from '@/components/ui'
import { leavePage } from '@/components/unsaved-changes'
import { MoreInfoBar } from '@/components/verification/more-info-bar'
import { VerificationProvider } from '@/components/verification/verification-provider'
import { isUnauthorized } from '@/lib/api-error'
import { verificationState } from '@/lib/organization/verification'
import { useHiringMe, useKyb, useMe } from '@/lib/queries'
import { requests } from '@/lib/requests'
import { signedOut } from '@/lib/session'
import { useSessionStatus } from '@/lib/use-session-status'

import type { SignOutNotice } from '@/lib/session'
import type { ReactNode } from 'react'

type SidebarKind = 'open' | 'rail'

/** Which screens show each sidebar while both are on the page. The 768px is the effect's below. */
const SHOWN_ON: Record<SidebarKind, string> = {
  open: 'contents max-[768px]:hidden',
  rail: 'contents min-[768px]:hidden',
}

/** The contract's page needs the width, so it starts beside the icon rail (Figma 11311:255839). */
const isContractPage = (path: string): boolean => path.endsWith('/contract')

function DashboardLayout({ children }: { children: ReactNode }) {
  const me = useMe()
  const hiringMe = useHiringMe()
  // Null in the server's HTML and until this has run in the browser: which sidebar the screen needs
  // isn't known yet. `first` is the one it started with.
  const [sidebar, setSidebar] = useState<{ first: SidebarKind; collapsed: boolean } | null>(null)
  const onContract = isContractPage(usePathname())
  // Opened by hand there; the other pages keep their own.
  const [openOnContract, setOpenOnContract] = useState(false)
  const [signOutFailed, setSignOutFailed] = useState(false)
  const session = useSessionStatus()

  // Not in Figma, which is only drawn on desktop: below 768px the sidebar
  // starts as its icon rail so the page keeps the width. It follows the
  // screen each time it crosses 768px; in between, the toggle decides.
  useEffect(() => {
    const narrow = window.matchMedia('(width < 768px)')
    const follow = () =>
      setSidebar((current) => ({
        first:
          current?.first ??
          (narrow.matches || isContractPage(window.location.pathname) ? 'rail' : 'open'),
        collapsed: narrow.matches,
      }))
    follow()
    narrow.addEventListener('change', follow)
    return () => narrow.removeEventListener('change', follow)
  }, [])

  async function handleSignOut(why?: SignOutNotice) {
    setSignOutFailed(false)
    try {
      await requests.logout()
    } catch (error) {
      // Only the API can end the session: its cookie is out of this page's reach.
      // Going to sign-in anyway would look signed out while the next person at
      // this computer could still open the dashboard.
      if (!isUnauthorized(error)) {
        setSignOutFailed(true)
        return
      }
    }
    signedOut(why)
  }

  const workspaceName =
    hiringMe.data?.company_name ||
    me.data?.legal_full_name ||
    me.data?.first_name ||
    me.data?.email ||
    'Your workspace'

  // The company's KYB state decides it; until that has loaded, or where none can
  // be read, a workspace counts as still under review until onboarding completes.
  const kyb = useKyb()
  const verification = verificationState(kyb.data, me.data?.onboarding?.status === 'completed')

  // While the account loads, the shell and the page draw straight away with
  // placeholders (Not in Figma), so the page's own requests (the jobs list,
  // say) go out alongside the account's rather than after it. Only for the
  // first load: a query that has failed goes back to "pending" each time
  // something asks for it again.
  const accountLoading = me.isPending && me.errorUpdateCount === 0
  // Signed out: the page is left empty while the redirect to sign-in runs (providers/session.tsx).
  const leaving = session === 'left'

  const notice = signOutFailed
    ? {
        key: 'sign-out-failed',
        content: (
          <BannerLarge
            state="error"
            title="You’re still signed in"
            subText="We couldn’t sign you out. Check your connection and try again."
            onClose={() => setSignOutFailed(false)}
            secondaryAction={{ label: 'Try again', onClick: () => void handleSignOut() }}
          />
        ),
      }
    : session === 'held'
      ? {
          key: 'session-held',
          content: (
            <BannerLarge
              state="warning"
              title="Your session ended"
              subText="Sign in again in a new tab, then come back here and save. This page keeps what you typed."
              showCloseButton={false}
              secondaryAction={{
                label: 'Sign in',
                onClick: () => window.open('/login', '_blank'),
              }}
            />
          ),
        }
      : null

  return (
    // data-dashboard-shell: from 1600px wide the text is a step bigger (globals.css).
    // inert: on the way to sign-in, a click on another page would cancel the move.
    <div data-dashboard-shell className="flex h-dvh w-full flex-col bg-bg-primary" inert={leaving}>
      <VerificationProvider
        state={verification}
        kyb={kyb.data}
        userId={me.data?.id}
        onSignOut={(why) => void handleSignOut(why)}
      >
        {/* Waits for the API, which doesn't say yet that details were asked for. */}
        {kyb.data?.more_info_requested && verification === 'pending' ? <MoreInfoBar /> : null}
        <div className="flex min-h-0 w-full flex-1">
          {/* Both sidebars at first, and CSS shows the right one, so on a phone the page doesn't start
          beside the open sidebar and slide over as it closes. Then only that one stays. */}
          {(['open', 'rail'] as const)
            .filter((kind) => (sidebar ? kind === sidebar.first : !onContract || kind === 'rail'))
            .map((kind) => (
              <div key={kind} className={sidebar || onContract ? 'contents' : SHOWN_ON[kind]}>
                <DashboardSidebar
                  workspaceName={workspaceName}
                  collapsed={
                    onContract ? !openOnContract : sidebar ? sidebar.collapsed : kind === 'rail'
                  }
                  verification={verification}
                  failureReason={kyb.data?.failure_reason}
                  loading={accountLoading}
                  onToggleCollapsed={() =>
                    onContract
                      ? setOpenOnContract(!openOnContract)
                      : setSidebar(
                          (current) => current && { ...current, collapsed: !current.collapsed },
                        )
                  }
                  onSignOut={() => leavePage(() => void handleSignOut())}
                />
              </div>
            ))}
          {/* The frame insets the content card 5px from the shell on three sides
          and gives it its own surface, hairline and 10px radius (Figma's Slot
          in 10670:729360). The hairline is an inset outline so it takes no
          layout space, like a Figma stroke; a real border would push every
          child half a pixel off the design. It's drawn over the card, not on
          it: the pinned toolbars and table headers would cover it, and it
          would stop part way down. z-20 is over those, under the panels. The
          card's clear side and foot borders keep its content inside the line
          (Figma's starts 0.5px in at the sides): both are see-through, so a
          line running across it would show a brighter spot where they cross. */}
          <main className="flex min-w-0 flex-1 flex-col py-[5px] pr-[5px]">
            <div className="relative flex min-h-0 flex-1 flex-col after:pointer-events-none after:absolute after:inset-0 after:z-20 after:rounded-lg-10 after:outline-[0.5px] after:-outline-offset-[0.5px] after:outline-border-transparent-medium after:content-['']">
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-lg-10 border-x-[0.5px] border-b-[0.5px] border-transparent bg-bg-secondary">
                {leaving ? null : children}
              </div>
            </div>
          </main>
        </div>
      </VerificationProvider>
      {/* Not in Figma. Neither has a timer: they have to be seen. */}
      <Toaster
        toast={notice ? { ...notice, position: 'bottom-right' } : null}
        onDismiss={() => setSignOutFailed(false)}
      />
    </div>
  )
}

export default DashboardLayout
