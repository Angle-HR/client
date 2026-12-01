'use client'

import { MaskIcon } from '../icons/mask-icon'

interface SidebarTitleProps {
  label: string
  hoverable?: boolean
  closed?: boolean
  onToggle?: () => void
  /** id of the item list this title controls, for aria-controls. */
  controls?: string
  className?: string
}

// Built from sidebar.figma.ts (SIDEBAR_TITLE). Hover fades in over 50ms with
// Figma's ease in and out over 50ms with its ease out.
// hoverable=false renders as a real heading: Figma's Hoverable=no has no caret
// and nothing to activate. (Figma oddity, kept out: on mouse enter it turns
// into the hoverable hover row.)
function SidebarTitle({
  label,
  hoverable = true,
  closed = false,
  onToggle,
  controls,
  className = '',
}: SidebarTitleProps) {
  if (!hoverable) {
    return (
      <h3
        className={`flex h-[28px] w-full items-center gap-[4px] px-[8px] py-[7px] text-body-xs leading-[19.2px] font-medium text-text-secondary ${className}`}
      >
        {label}
      </h3>
    )
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!closed}
      aria-controls={controls}
      className={`group flex h-[28px] w-full cursor-pointer items-center gap-[4px] rounded-sm-7 px-[8px] py-[7px] text-left text-body-xs leading-[19.2px] font-medium text-text-secondary transition-colors duration-50 ease-figma-out hover:bg-bg-transparent-lighter hover:text-text-primary hover:ease-figma-in ${className}`}
    >
      {label}
      {/* The library's solid caret: chev-down open, chev-right closed (the same
          glyph turned). It turns with the group (sidebar.figma.ts
          SIDEBAR_GROUP): 50ms opening, 100ms closing, on Figma's curves. */}
      <MaskIcon
        src="/dashboard/icons/chev-down-solid.svg"
        size={10}
        className={`transition-transform motion-reduce:transition-none ${
          closed
            ? '-rotate-90 duration-100 ease-[cubic-bezier(0.95,-0.04,0.64,0.95)]'
            : 'duration-50 ease-[cubic-bezier(0.04,0.56,1,0.61)]'
        }`}
      />
    </button>
  )
}

export { SidebarTitle }
export type { SidebarTitleProps }
