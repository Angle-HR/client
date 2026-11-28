import { Notification, type NotificationSize } from '../notification/notification'

import type { HTMLAttributes } from 'react'


type BadgeSize = 'sm' | 'md' | 'lg' | 'xl'

interface NotificationBadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'color'> {
  size?: BadgeSize
  count?: number
  showNumber?: boolean
  className?: string
}

const NOTIFICATION_SIZE: Record<BadgeSize, NotificationSize> = {
  sm: 'small',
  md: 'medium',
  lg: 'large',
  xl: 'xlarge',
}

/**
 * The avatar's unread dot. Figma's avatars use the 🔔 Notification component
 * (Red, not padded), so this is that component under the avatar's size names.
 * Not in Figma: the number, at xl only.
 */
function NotificationBadge({
  size = 'md',
  count,
  showNumber = false,
  className = '',
  ...props
}: NotificationBadgeProps) {
  return (
    <Notification
      size={NOTIFICATION_SIZE[size]}
      withText={size === 'xl' && showNumber && count !== undefined}
      count={count}
      className={className}
      {...props}
    />
  )
}

export { NotificationBadge }
export type { NotificationBadgeProps, BadgeSize }
