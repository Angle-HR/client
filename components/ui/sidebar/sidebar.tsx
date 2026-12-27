import { SidebarEdge } from './sidebar-edge'

import type { ReactNode } from 'react'

interface SidebarProps {
  /**
   * Icon-only rail. 49px against 220px open (Figma's "Closed" state is 52px;
   * changed at the designer's request, sidebar.figma.ts) — the children are
   * responsible for rendering themselves collapsed.
   */
  collapsed?: boolean
  companySelector?: ReactNode
  /** Group Item sections for the scrollable nav area. */
  children: ReactNode
  /** Upgrade/invite CTA above the footer. */
  cta?: ReactNode
  footer?: ReactNode
  /**
   * Not in Figma: makes the sidebar's edge a handle that closes and opens it on
   * a click and changes its width when dragged. Called to close or open it.
   */
  onEdgeToggle?: () => void
  className?: string
}

/**
 * Composes Company Selector + scrollable nav + CTA + footer.
 *
 * Every value below is derived from the Figma sidebar-state nodes rather than
 * chosen: the 220x832 open frame puts its content wrapper at x=8 y=12 (so px-8
 * pt-12), ends the help row 12px above the bottom (pb-12), and leaves 8px
 * between the wrapper, the CTA and the footer. Inside, the selector sits 24px
 * above the nav, groups are 13px apart, and the two ungrouped items 2px. The
 * collapsed frame shares all of it except its width and outer gap.
 */
function Sidebar({
  collapsed = false,
  companySelector,
  children,
  cta,
  footer,
  onEdgeToggle,
  className = '',
}: SidebarProps) {
  return (
    <nav
      aria-label="Primary"
      // Stays at Figma's size on wide screens (globals.css, "Wide screens").
      data-fixed-type=""
      // Not in Figma, which only draws the two states: the width eases between
      // them over 200ms on the strong ease-out, and every part inside moves on
      // the same timing (item.tsx, group-item.tsx, company-selector.tsx), so
      // nothing jumps when the sidebar opens or closes.
      className={`relative flex h-full shrink-0 flex-col px-[8px] py-[12px] transition-[width,gap] duration-200 ease-out-strong motion-reduce:transition-none data-resizing:transition-none ${
        collapsed
          ? 'w-[49px] gap-[40px]'
          : `gap-[8px] ${onEdgeToggle ? 'w-[var(--sidebar-open,220px)]' : 'w-[220px]'}`
      } ${onEdgeToggle ? '[--sidebar-open:var(--sidebar-width,220px)]' : ''} ${className}`}
    >
      {/* Only the nav scrolls. The selector's menu is 246px wide and its theme
          flyout sits beyond that, so it can't live inside an overflow box —
          overflow-y:auto forces overflow-x too and clipped both to 220px. */}
      <div className="flex min-h-0 flex-1 flex-col gap-[24px]">
        {companySelector}
        {/* overflow-x-hidden: while the sidebar narrows, the labels fading out
            are clipped here rather than scrolling the list sideways. */}
        <div className="flex min-h-0 flex-1 flex-col gap-[13px] overflow-x-hidden overflow-y-auto">
          {children}
        </div>
      </div>
      {cta ? (
        // Not in Figma, which drops the CTA on the rail: it fades out over
        // 100ms, clipped to the narrowing sidebar, then leaves the layout.
        // Opening, it's back at once and the widening sidebar uncovers it.
        <div
          aria-hidden={collapsed || undefined}
          inert={collapsed}
          className={`flex overflow-hidden transition-[opacity,display] transition-discrete duration-100 ease-out-strong ${
            collapsed ? 'hidden opacity-0' : 'opacity-100'
          }`}
        >
          {cta}
        </div>
      ) : null}
      {footer}
      {onEdgeToggle ? <SidebarEdge collapsed={collapsed} onToggle={onEdgeToggle} /> : null}
    </nav>
  )
}

export { Sidebar }
export type { SidebarProps }
