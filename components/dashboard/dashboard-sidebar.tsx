'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'

import {
  DashboardIcon,
  NAV_GROUPS,
  NavIcon,
  SHOW_UNBUILT_NAV,
  TOP_LINKS,
} from '@/components/dashboard/nav-config'
import {
  Button,
  CompanySelector,
  RingSpinner,
  Sidebar,
  SidebarGroupItem,
  SidebarItem,
} from '@/components/ui'
import { leavePage, openMail } from '@/components/unsaved-changes'
import { VerificationFailedCard } from '@/components/verification/verification-failed-card'
import { useOpenVerification } from '@/components/verification/verification-provider'
import { buildFeedbackMailto } from '@/lib/feedback'
import { verificationFailure } from '@/lib/organization/verification'
import { useTheme } from '@/providers/theme'

import type { VerificationState } from '@/lib/organization/verification'
import type { ThemePreference } from '@/lib/theme'

const THEME_LABELS: Record<ThemePreference, string> = {
  light: 'Light mode',
  dark: 'Dark mode',
  system: 'System theme',
}

interface DashboardSidebarProps {
  workspaceName: string
  collapsed: boolean
  /** Swaps the CTA for the verification's status button, or its red card. */
  verification: VerificationState
  /** Which red card a failed verification gets. */
  failureReason?: string
  /**
   * Not in Figma: the account is still loading, so the workspace name is a
   * placeholder and the CTA, which depends on verification, waits.
   */
  loading?: boolean
  onToggleCollapsed: () => void
  onSignOut: () => void
}

/** 14px in the dropdown, against 13px in the nav. */
function MenuIcon({ name }: { name: string }) {
  return <DashboardIcon name={name} size={14} />
}

/**
 * The product's own navigation, wrapping the design-system Sidebar. Everything
 * here — the groups, their order, the icons — comes from the Figma sidebar
 * states; the collapsed rail is the same tree rendered icon-only.
 */
function DashboardSidebar({
  workspaceName,
  collapsed,
  verification,
  failureReason,
  loading = false,
  onToggleCollapsed,
  onSignOut,
}: DashboardSidebarProps) {
  const pathname = usePathname()
  // Groups start open; a group's title closes and reopens it.
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(() => new Set())
  const toggleGroup = (key: string, open: boolean) =>
    setClosedGroups((current) => {
      const next = new Set(current)
      if (open) next.delete(key)
      else next.add(key)
      return next
    })
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const openVerification = useOpenVerification()

  return (
    <Sidebar
      collapsed={collapsed}
      onEdgeToggle={onToggleCollapsed}
      companySelector={
        <CompanySelector
          currentCompany={{ name: workspaceName }}
          loading={loading}
          collapsed={collapsed}
          iconButtonLabel={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onIconButtonIcon={<MenuIcon name="sidebar-toggle" />}
          onIconButtonClick={onToggleCollapsed}
          menuItems={[
            {
              key: 'account',
              label: 'Account settings',
              icon: <MenuIcon name="menu-user" />,
              onClick: () => leavePage(() => router.push('/dashboard/settings/account')),
            },
            {
              key: 'members',
              label: 'Invite and manage members',
              icon: <MenuIcon name="menu-plus" />,
            },
            {
              key: 'workspace',
              label: 'Workspace settings',
              icon: <MenuIcon name="menu-cog" />,
              dividerBefore: true,
            },
            {
              key: 'theme',
              label: THEME_LABELS[theme],
              icon: (
                <MenuIcon
                  name={
                    theme === 'dark' ? 'menu-moon' : theme === 'light' ? 'menu-sun' : 'menu-desktop'
                  }
                />
              ),
              submenu: [
                { key: 'light', label: 'Light mode', icon: <MenuIcon name="menu-sun" /> },
                { key: 'dark', label: 'Dark mode', icon: <MenuIcon name="menu-moon" /> },
                { key: 'system', label: 'System theme', icon: <MenuIcon name="menu-desktop" /> },
              ].map((option) => ({
                ...option,
                selected: option.key === theme,
                onClick: () => setTheme(option.key as ThemePreference),
              })),
            },
            {
              key: 'signout',
              dividerBefore: true,
              label: 'Sign out',
              icon: <MenuIcon name="menu-sign-out" />,
              onClick: onSignOut,
            },
          ]}
        />
      }
      // While KYB is running the frame puts the verification status here in
      // place of the feedback button; both are the same secondary button. The
      // design drops it on the rail — there is no room for it on the rail — so the
      // Sidebar fades it out there (it's passed either way).
      cta={
        // The block over an inactive company leaves the sidebar bare (6085:74693).
        loading || verification === 'inactive' ? undefined : verification === 'failed' ? (
          <VerificationFailedCard
            failure={verificationFailure(failureReason)}
            onAction={openVerification}
          />
        ) : verification === 'not-started' ? (
          // Not in Figma, which has no state for a company nobody has sent for
          // checking yet. Without a way in, it could never publish a job.
          <Button
            variant="secondary"
            accent="default"
            size="sm"
            className="w-fit"
            aria-haspopup="dialog"
            onClick={openVerification}
          >
            Verify your company
          </Button>
        ) : verification === 'pending' ? (
          <Button
            variant="secondary"
            accent="default"
            size="sm"
            className="w-fit"
            // Not in Figma, whose icon/spinner-dual (6094:97481) is ten still
            // dots: a simpler ring that turns slowly (RingSpinner).
            iconPrefix={<RingSpinner className="size-[14px]" />}
            // Figma opens its "Verification in progress" dialog over the page.
            aria-haspopup="dialog"
            onClick={openVerification}
          >
            Verification in progress
          </Button>
        ) : (
          <Button
            variant="secondary"
            accent="default"
            size="sm"
            className="w-fit"
            onClick={() => openMail(buildFeedbackMailto())}
          >
            Send us feedback
          </Button>
        )
      }
      footer={
        SHOW_UNBUILT_NAV ? (
          <SidebarItem
            label="Help"
            href="/dashboard/help"
            icon={<NavIcon name="question-mark" />}
            disabled
            collapsed={collapsed}
          />
        ) : undefined
      }
    >
      <div className="flex flex-col gap-[2px]">
        {TOP_LINKS.map((link) => (
          <SidebarItem
            key={link.key}
            label={link.label}
            href={link.href}
            icon={<NavIcon name={link.icon} />}
            notificationCount={link.notificationCount}
            unread={link.unread}
            disabled={link.disabled}
            active={pathname === link.href}
            collapsed={collapsed}
          />
        ))}
      </div>

      {NAV_GROUPS.map((group) => (
        <SidebarGroupItem
          key={group.key}
          title={group.title}
          collapsed={collapsed}
          open={!closedGroups.has(group.key)}
          onToggle={(open) => toggleGroup(group.key, open)}
          items={group.items.map((item) => ({
            label: item.label,
            href: item.href,
            icon: <NavIcon name={item.icon} />,
            active: pathname === item.href,
            disabled: item.disabled,
            collapsed,
          }))}
        />
      ))}
    </Sidebar>
  )
}

export { DashboardSidebar }
