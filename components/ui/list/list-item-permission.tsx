'use client'

import { Button } from '../button/button'
import { MaskIcon } from '../icons/mask-icon'
import { Chip } from '../tags/chip'
import { Tag } from '../tags/tag'

import { PERMISSION_STATUS } from './list-item-permission.figma'

import type { ButtonHTMLAttributes, ReactNode } from 'react'

type PermissionStatus = 'active' | 'invited' | 'declined'

interface ListItemPermissionProps {
  /** The person's email, shown as a transparent chip. */
  email: string
  /**
   * The person's name. With it the row is Figma's team member (avatar and
   * name); without it, someone invited by email, shown with a person icon.
   */
  name?: string
  /** A 20px avatar for a team member. Figma's "🔄 Swap". */
  avatar?: ReactNode
  /** Figma's Type: Active has no tag; Invited is teal, Declined red. */
  status?: PermissionStatus
  /** The button's label. Figma: "Manage", or "Options" for a declined invite. */
  actionLabel?: string
  /** Extra props for the button, e.g. `aria-haspopup` and `aria-expanded` for a menu. */
  actionProps?: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'>
  onAction?: ButtonHTMLAttributes<HTMLButtonElement>['onClick']
  className?: string
}

/** One person with access, and what you can do about it. Figma: List Item/Permission (9126:476057). */
function ListItemPermission({
  email,
  name,
  avatar,
  status = 'active',
  actionLabel,
  actionProps,
  onAction,
  className = '',
}: ListItemPermissionProps): ReactNode {
  const teamMember = Boolean(name)
  const tag = PERMISSION_STATUS[status]
  const label = actionLabel ?? (!teamMember && status === 'declined' ? 'Options' : 'Manage')

  return (
    <div
      className={`flex h-[32px] min-w-0 items-center justify-between gap-[2px] rounded-lg-10 ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-[4px]">
        {teamMember ? (
          // Not in Figma: the name keeps its full width up to 60% of the row, so
          // a long email shortens first and the person stays recognisable.
          <span className="flex max-w-[60%] min-w-0 shrink-0 items-center gap-[4px]">
            <span className="inline-flex shrink-0">{avatar}</span>
            <span className="truncate text-body-s font-medium text-text-primary">{name}</span>
          </span>
        ) : (
          <span className="inline-flex size-[20px] shrink-0 text-text-tertiary" aria-hidden="true">
            <MaskIcon src="/dashboard/icons/user-circle-solid.svg" size={20} />
          </span>
        )}
        {/* The chip caps itself at its container's width and ends in "…". Without a
            name it moves left by its own 4px inset so the email lines up with names. */}
        <span className={`flex min-w-0 shrink ${teamMember ? '' : '-ml-[4px]'}`}>
          <Chip label={email} fill="transparent" tone="secondary" withIcon={false} />
        </span>
        {tag ? (
          <Tag label={tag.label} color={tag.color} size="xs" weight="medium" className="shrink-0" />
        ) : null}
      </div>
      {/* Not in Figma: the action takes at most 45% of the row, so a long
          (translated) label ends in "…" rather than squeezing the name. */}
      <span className="flex max-w-[45%] shrink-0">
        <Button
          {...actionProps}
          variant="tertiary"
          accent="default"
          size="sm"
          onClick={onAction}
          iconSuffix={<MaskIcon src="/dashboard/icons/chevron-down-solid.svg" size={14} />}
        >
          {label}
        </Button>
      </span>
    </div>
  )
}

export { ListItemPermission }
export type { ListItemPermissionProps, PermissionStatus }
