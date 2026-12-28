'use client'

import { useState } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Button } from '@/components/ui/button'
import { CompanySelector, Sidebar, SidebarGroupItem, SidebarItem } from '@/components/ui/sidebar'

// Figma's Side-bar frame (7747:274577): the selector, two top links, two
// groups and the CTA. Click an item, a group title, the workspace name or the
// sidebar toggle, or drag the sidebar's right edge.
const GROUPS = [
  {
    key: 'hiring',
    title: 'Hiring',
    items: [
      ['jobs', 'Jobs', 'briefcase'],
      ['candidates', 'Candidates', 'funnel'],
      ['workflow', 'Workflow', 'squares-plus'],
      ['interview', 'Interview', 'chat-bubble'],
      ['onboarding', 'Onboarding', 'plus-circle'],
    ],
  },
  {
    key: 'team',
    title: 'Team',
    items: [
      ['employees', 'Employees', 'user'],
      ['documents', 'Documents', 'document'],
      ['compliance', 'Compliance', 'shield-check'],
      ['analytics', 'Analytics', 'presentation-chart'],
    ],
  },
] as const

const THEMES = [
  ['light', 'Light mode', 'menu-sun'],
  ['dark', 'Dark mode', 'menu-moon'],
  ['system', 'System theme', 'menu-desktop'],
] as const

export default function SidebarOverview() {
  const [collapsed, setCollapsed] = useState(false)
  const [current, setCurrent] = useState('candidates')
  const [open, setOpen] = useState<Record<string, boolean>>({ hiring: true, team: true })
  const [theme, setTheme] = useState<string>('system')
  const navIcon = (name: string) => <DashboardIcon name={name} size={13} />
  const menuIcon = (name: string) => <DashboardIcon name={name} size={14} />
  const themeRow = THEMES.find(([key]) => key === theme)!

  return (
    // As wide as the sidebar gets, so its left side stays put while you drag.
    <div className="flex h-[560px] w-[320px] max-w-full items-stretch">
      <Sidebar
        collapsed={collapsed}
        // The line on the right: drag it, or click it. Leave this out for a fixed width.
        onEdgeToggle={() => setCollapsed(!collapsed)}
        companySelector={
          <CompanySelector
            currentCompany={{ name: 'Revolut International' }}
            collapsed={collapsed}
            iconButtonLabel={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onIconButtonIcon={menuIcon('sidebar-toggle')}
            onIconButtonClick={() => setCollapsed(!collapsed)}
            menuItems={[
              { key: 'account', label: 'Account settings', icon: menuIcon('menu-user') },
              {
                key: 'members',
                label: 'Invite and manage members',
                icon: menuIcon('menu-plus'),
              },
              {
                key: 'workspace',
                label: 'Workspace settings',
                icon: menuIcon('menu-cog'),
                dividerBefore: true,
              },
              {
                key: 'theme',
                label: themeRow[1],
                icon: menuIcon(themeRow[2]),
                submenu: THEMES.map(([key, label, name]) => ({
                  key,
                  label,
                  icon: menuIcon(name),
                  selected: key === theme,
                  onClick: () => setTheme(key),
                })),
              },
              {
                key: 'signout',
                label: 'Sign out',
                icon: menuIcon('menu-sign-out'),
                dividerBefore: true,
              },
            ]}
          />
        }
        // Passed open and closed: the sidebar fades it out on the rail.
        cta={
          <Button variant="secondary" accent="default" size="sm" className="w-fit">
            Send us feedback
          </Button>
        }
      >
        <div className="flex flex-col gap-[2px]">
          <SidebarItem
            label="Inbox"
            icon={navIcon('inbox')}
            notificationCount={12}
            active={current === 'inbox'}
            onClick={() => setCurrent('inbox')}
            collapsed={collapsed}
          />
          <SidebarItem
            label="Schedule"
            icon={navIcon('calendar')}
            unread
            active={current === 'schedule'}
            onClick={() => setCurrent('schedule')}
            collapsed={collapsed}
          />
        </div>
        {GROUPS.map((group) => (
          <SidebarGroupItem
            key={group.key}
            title={group.title}
            open={open[group.key]}
            onToggle={(next) => setOpen({ ...open, [group.key]: next })}
            collapsed={collapsed}
            items={group.items.map(([key, label, name]) => ({
              label,
              icon: navIcon(name),
              active: current === key,
              onClick: () => setCurrent(key),
              collapsed,
            }))}
          />
        ))}
      </Sidebar>
    </div>
  )
}
