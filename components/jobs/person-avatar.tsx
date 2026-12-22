import { Avatar, getInitials } from '@/components/ui'

import type { JobManager } from '@/lib/jobs/types'

interface PersonAvatarProps {
  person: Pick<JobManager, 'name' | 'colour' | 'avatarUrl'>
  size?: 14 | 16 | 20 | 24 | 32
  /** Filter chips draw people as circles; everywhere else they are square. */
  circular?: boolean
}

/**
 * A person as the jobs screens draw them: a square avatar with a hairline
 * edge, showing their photo when there is one and their initial when
 * there is not. Figma: avatar/avatar with Circular=no, or yes on filter chips.
 */
function PersonAvatar({ person, size = 14, circular = false }: PersonAvatarProps) {
  return (
    <Avatar
      size={size}
      circular={circular}
      // Photos use Figma's "with border" image; initials have their own 0.5px edge.
      type={person.avatarUrl ? 'image-border' : 'initials'}
      src={person.avatarUrl}
      text={getInitials(person.name, 1)}
      colour={person.colour}
    />
  )
}

export { PersonAvatar }
export type { PersonAvatarProps }
