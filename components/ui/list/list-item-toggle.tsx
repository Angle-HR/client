'use client'

import { type ReactNode } from 'react'

import { Toggle } from '../selection-controls/toggle'

import { ListItemContent, type SubTextAlignment } from './list-item-content'

import type { ListItemSize } from './list-item-shared'

interface ListItemToggleProps {
  mainText: string
  subText?: string
  subText2?: string
  /** Figma's toggle row uses left-aligned sub-text ("Main · Sub"). */
  subTextAlignment?: SubTextAlignment
  withIcon?: boolean
  iconContainer?: boolean
  icon?: ReactNode
  checked?: boolean
  onChange?: (checked: boolean) => void
  /** Figma "🏗️ Height": 32 (default) or 24. */
  size?: ListItemSize
  /** Figma "padded": 6px left and right (default), or none. */
  padded?: boolean
  /**
   * Figma "Toggle Position": `right` (default) puts the toggle at the far end,
   * 10px from the text; `left` puts it first, 7px before the icon and text.
   */
  togglePosition?: 'right' | 'left'
  /** Not in Figma. */
  disabled?: boolean
  className?: string
}

const HEIGHT: Record<ListItemSize, string> = { 32: 'h-[32px]', 24: 'h-[24px]' }

function ListItemToggle({
  mainText,
  subText,
  subText2,
  subTextAlignment = 'left',
  withIcon = true,
  iconContainer = false,
  icon,
  checked = false,
  onChange,
  size = 32,
  padded = true,
  togglePosition = 'right',
  disabled = false,
  className = '',
}: ListItemToggleProps) {
  const left = togglePosition === 'left'
  const classes = [
    // Figma: no corner radius, no hover fill and no motion; a 10px gap, or 7px with the toggle on the left.
    'flex w-full items-center',
    left ? 'gap-[7px]' : 'gap-[10px]',
    HEIGHT[size],
    padded ? 'px-[6px]' : '',
    disabled ? 'opacity-40 pointer-events-none' : '',
    className,
  ].join(' ')

  const toggle = (
    <Toggle
      size="sm"
      toggled={checked}
      onChange={onChange}
      disabled={disabled}
      aria-label={mainText}
    />
  )
  return (
    <div className={classes} data-toggle-position={togglePosition}>
      {left && toggle}
      <ListItemContent
        mainText={mainText}
        subText={subText}
        subText2={subText2}
        subTextAlignment={subTextAlignment}
        withIcon={withIcon}
        iconContainer={iconContainer}
        icon={icon}
        size={size}
      />
      {!left && toggle}
    </div>
  )
}

export { ListItemToggle }
export type { ListItemToggleProps }
