'use client'

import { useId } from 'react'

import { SidebarItem, type SidebarItemProps } from './item'
import { SidebarTitle } from './title'

type SidebarItemData = SidebarItemProps

interface SidebarGroupItemProps {
  title: string
  items: SidebarItemData[]
  open?: boolean
  /** Rail mode: the group title is dropped and items render icon-only. */
  collapsed?: boolean
  onToggle?: (open: boolean) => void
  className?: string
}

// grid-template-rows 0fr/1fr is the dependency-free way to transition to an
// intrinsic ("auto") height — no JS measurement needed, and it naturally
// handles content whose height isn't known ahead of time.
// Timing from sidebar.figma.ts (SIDEBAR_GROUP): Figma opens a group in 50ms and
// closes it in 100ms, each on its own curve. CSS uses the new state's timing.
function SidebarGroupItem({
  title,
  items,
  open = true,
  collapsed = false,
  onToggle,
  className = '',
}: SidebarGroupItemProps) {
  const listId = useId()

  return (
    <section className={`flex w-full flex-col items-start ${className}`} aria-label={title}>
      {/* The rail has no room for a title, and collapsing a group there would
          leave no way to reopen it — so groups always render open when collapsed. */}
      {!collapsed && (
        <SidebarTitle
          label={title}
          closed={!open}
          controls={listId}
          onToggle={onToggle ? () => onToggle(!open) : undefined}
        />
      )}
      <div
        id={listId}
        // Removed from the tab order while collapsed — visually hiding via
        // height alone would leave the items keyboard-reachable.
        inert={!collapsed && !open}
        className={`grid w-full transition-[grid-template-rows] motion-reduce:transition-none ${
          collapsed || open
            ? 'grid-rows-[1fr] duration-50 ease-[cubic-bezier(0.04,0.56,1,0.61)]'
            : 'grid-rows-[0fr] duration-100 ease-[cubic-bezier(0.95,-0.04,0.64,0.95)]'
        }`}
      >
        <ul className="flex min-h-0 flex-col gap-[2px] overflow-hidden">
          {items.map((item, i) => (
            <li key={item.href ?? item.label ?? i}>
              <SidebarItem {...item} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export { SidebarGroupItem }
export type { SidebarGroupItemProps, SidebarItemData }
