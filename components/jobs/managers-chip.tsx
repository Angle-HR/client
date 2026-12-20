import { DashboardIcon } from '@/components/dashboard/nav-config'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Avatar, AvatarStack, Chip } from '@/components/ui'
import { listNames } from '@/lib/jobs/people'

import type { JobManager } from '@/lib/jobs/types'

/**
 * Who manages a job, as shown in the "Managed by" column and on cards.
 * Figma: the "Managed by state when the number of assignee changes" frame
 * (7964:213086).
 *
 * One manager shows an avatar and a name. Several show a stack of up to three
 * avatars and a trailing tile — a plus up to three people, an ellipsis beyond.
 *
 * At rest the chip is Figma's Chip at rest: transparent for one person, the
 * Default fill for several. Figma's frame draws the three-person chips in the
 * Chip's hover state; that darker fill is used for hover only (the user's call,
 * 20 Dec). In a picker (`hoverable`) the chip takes the hover fill while the
 * pointer is on it or its list is open; for one person that is not in Figma,
 * whose transparent Chip has no hover.
 */
function ManagersChip({
  managers,
  hoverable = false,
}: {
  managers: JobManager[]
  /** Inside a `group/managers` trigger: hover and an open list darken the chip. */
  hoverable?: boolean
}) {
  const hover = hoverable
    ? 'group-hover/managers:bg-bg-transparent-medium group-aria-expanded/managers:bg-bg-transparent-medium'
    : ''
  const [first] = managers
  if (!first) return null

  if (managers.length === 1) {
    return (
      <Chip
        fill="transparent"
        tone="secondary"
        label={first.name}
        icon={<PersonAvatar person={first} />}
        className={`max-w-full min-w-0 ${hover}`}
      />
    )
  }

  const shown = managers.slice(0, 3)
  return (
    <span
      role="img"
      aria-label={`Managed by ${listNames(managers.map((manager) => manager.name))}`}
      title={listNames(managers.map((manager) => manager.name))}
      className={`inline-flex h-[20px] shrink-0 items-center rounded-sm-7 bg-bg-transparent-light px-[3px] transition-colors duration-[50ms] ease-figma-out group-hover/managers:ease-figma-in ${hover}`}
    >
      {/* Figma: avatar/avatar-stack (709:48349), 14px, "with more": each
          face is cut where the next one overlaps it, and the blue tile (a
          plus up to three people, an ellipsis beyond) sits on top. */}
      <AvatarStack
        size={14}
        maxVisible={3}
        more={
          <Avatar
            size={14}
            circular={false}
            type="icon"
            colour="blue"
            icon={
              <DashboardIcon
                name={managers.length > 3 ? 'ellipsis-horizontal-solid' : 'plus-solid'}
                size={10}
              />
            }
          />
        }
      >
        {shown.map((manager) => (
          <PersonAvatar key={manager.id ?? manager.name} person={manager} />
        ))}
      </AvatarStack>
    </span>
  )
}

export { ManagersChip }
