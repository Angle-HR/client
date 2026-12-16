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
          leave no way to reopen it — so groups always render open when collapsed.
          Not in Figma: the title folds away (and back) with the sidebar, 200ms
          on the strong ease-out, so the items below glide rather than jump. It
          fades on the item labels' timing: out over 100ms, back over 150ms. */}
      <div
        aria-hidden={collapsed || undefined}
        inert={collapsed}
        className={`grid w-full transition-[grid-template-rows] duration-200 ease-out-strong motion-reduce:transition-none ${
          collapsed ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'
        }`}
      >
        <div
          className={`min-h-0 overflow-hidden transition-opacity ease-out-strong ${
            collapsed ? 'opacity-0 duration-100' : 'opacity-100 delay-50 duration-150'
          }`}
        >
          <SidebarTitle
            label={title}
            closed={!open}
            controls={listId}
            onToggle={onToggle ? () => onToggle(!open) : undefined}
          />
        </div>
      </div>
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
