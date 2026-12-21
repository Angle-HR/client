'use client'

import { type ReactNode } from 'react'

import { Floating, clampLeft } from '@/components/jobs/floating'
import { ListItemDefault, ListItemSelected } from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'

import type { AnchorRect } from '@/components/jobs/floating'

/**
 * The popover behind a person's access button on the Permissions step: opens
 * under its trigger, right-aligned to it. Figma: the access menus in 9270:377592,
 * 9270:377732 and the status sheet 9270:378362. The design system's
 * `FloatingInput`, placed by the jobs `Floating` so it portals out of the
 * scrolling page. Its children are `AccessMenuSection`s.
 */

interface AccessMenuProps {
  label: string
  anchor: AnchorRect
  onClose: () => void
  children: ReactNode
}

function AccessMenu({ label, anchor, onClose, children }: AccessMenuProps) {
  return (
    <Floating
      anchor={anchor}
      place={({ width, height }) => ({
        // Not in Figma, which only draws it below: with no room there, it opens above.
        top:
          anchor.bottom + 4 + height > window.innerHeight - 8
            ? Math.max(8, anchor.top - 4 - height)
            : anchor.bottom + 4,
        left: clampLeft(anchor.right - width, width),
      })}
      onClose={onClose}
    >
      <FloatingInput width={170} listProps={{ 'aria-label': label }}>
        {children}
      </FloatingInput>
    </Floating>
  )
}

interface AccessMenuSectionProps {
  /** The small grey heading, such as "Actions". */
  title?: string
  /** A line under the section, between a menu's levels and its actions. */
  border?: boolean
  children: ReactNode
}

function AccessMenuSection({ title, border, children }: AccessMenuSectionProps) {
  return (
    <FloatingInputSection title={title} border={border}>
      {children}
    </FloatingInputSection>
  )
}

interface AccessMenuItemProps {
  label: string
  /** Set on a level row: ticked when it is the current level. */
  checked?: boolean
  danger?: boolean
  onSelect: () => void
}

/** A level row is the design system's selected list item; an action row its default one. */
function AccessMenuItem({ label, checked, danger = false, onSelect }: AccessMenuItemProps) {
  if (checked !== undefined) {
    return <ListItemSelected size={24} mainText={label} selected={checked} onClick={onSelect} />
  }
  return (
    <ListItemDefault
      size={24}
      withIcon={false}
      mainText={label}
      danger={danger}
      onClick={onSelect}
    />
  )
}

export { AccessMenu, AccessMenuItem, AccessMenuSection }
