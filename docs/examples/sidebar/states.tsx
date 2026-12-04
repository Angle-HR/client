import { DashboardIcon } from '@/components/dashboard/nav-config'
import { SidebarItem, SidebarTitle } from '@/components/ui/sidebar'
import { Tag } from '@/components/ui/tags'

// Every Side-bar/Item and Side-bar/Title state, open and on the closed rail.
// Hover is pinned here with the same fill and colour as the hover classes.
const inbox = <DashboardIcon name="inbox" size={13} />
const HOVER = 'bg-bg-transparent-lighter! text-text-primary!'

const ROWS = [
  { state: 'Rest', props: {} },
  { state: 'Hover', props: { className: HOVER } },
  { state: 'Click (current page)', props: { active: true } },
  { state: 'With a count', props: { notificationCount: 12 } },
  { state: 'Unread', props: { unread: true } },
  { state: 'With a tag', props: { tag: <Tag label="New" color="blue" size="xs" /> } },
  { state: 'Loading', props: { loading: true } },
  // Not in Figma: a page that isn't ready yet.
  { state: 'Disabled (not in Figma)', props: { disabled: true } },
]

export default function SidebarStates() {
  return (
    <div className="flex flex-wrap items-start gap-[40px]">
      <div className="grid grid-cols-[auto_204px_29px] items-center gap-x-[24px] gap-y-[8px]">
        {ROWS.map(({ state, props }) => (
          <div key={state} className="contents">
            <span className="text-caption-m text-text-tertiary">{state}</span>
            <SidebarItem label="Inbox" icon={inbox} {...props} />
            {state === 'With a tag' ? (
              <span />
            ) : (
              <SidebarItem label="Inbox" icon={inbox} collapsed {...props} />
            )}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[auto_204px] items-center gap-x-[24px] gap-y-[8px]">
        <span className="text-caption-m text-text-tertiary">Open</span>
        <SidebarTitle label="Hiring" />
        <span className="text-caption-m text-text-tertiary">Closed</span>
        <SidebarTitle label="Hiring" closed />
        <span className="text-caption-m text-text-tertiary">Hover</span>
        <SidebarTitle label="Hiring" className={HOVER} />
        <span className="text-caption-m text-text-tertiary">Not hoverable</span>
        <SidebarTitle label="Hiring" hoverable={false} />
      </div>
    </div>
  )
}
