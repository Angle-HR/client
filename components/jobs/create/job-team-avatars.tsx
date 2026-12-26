'use client'

import { useMemo } from 'react'

import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Avatar, AvatarStack } from '@/components/ui'
import { AVATAR_STACK_MORE } from '@/components/ui/avatar/avatar-stack.figma'
import { HoverTooltip } from '@/components/ui/tooltip'
import { colourFor } from '@/lib/jobs/api'
import { LEVEL_MENU_LABEL, toAccessMembers } from '@/lib/jobs/permissions-step'
import { headerTeam } from '@/lib/jobs/publish-step'
import { useJob, useJobMembers, usePeople } from '@/lib/queries'

import type { HeaderMember } from '@/lib/jobs/publish-step'
import type { ReactNode } from 'react'

/**
 * Figma draws a team of two. A bigger team shows up to four faces and then the
 * stack's own "more" tile (not in Figma), so a person just added is seen.
 */
const SHOWN = 4

/**
 * The job's team as overlapping avatars in the header. Hovering a face shows
 * that person's name and access under it. Figma: avatar/avatar-stack
 * 9270:377327 and the "Tool tip" 9270:377328, which points at the second face.
 * Figma draws it on the Publish step; every step shows it, whatever the job's
 * status (the user's call, 23 Dec), following each change to who has access.
 */
function JobTeamAvatars({ team }: { team: HeaderMember[] }): ReactNode {
  if (team.length === 0) return null
  const rest = team.slice(SHOWN)
  return (
    <span
      role="img"
      aria-label={`Team: ${team.map((member) => `${member.name}, ${LEVEL_MENU_LABEL[member.level]}`).join('; ')}`}
      // Figma leaves 28.5px before Save as draft; the header's own gap is 10px.
      className="mr-[18.5px] inline-flex shrink-0 items-center"
    >
      {/* Figma: 20px standard stack, first face on top. */}
      <AvatarStack
        size={20}
        maxVisible={SHOWN}
        more={
          rest.length > 0 ? (
            <HoverTooltip
              label={`${rest.length} more`}
              subText={rest.map((member) => member.name).join(', ')}
              below
            >
              <Avatar size={20} {...AVATAR_STACK_MORE} aria-hidden="true" />
            </HoverTooltip>
          ) : undefined
        }
      >
        {team.map((member) => (
          <HoverTooltip
            key={member.id}
            label={member.name}
            subText={LEVEL_MENU_LABEL[member.level]}
            below
          >
            <PersonAvatar
              person={{ name: member.name, colour: colourFor(member.id) }}
              size={20}
              circular
            />
          </HoverTooltip>
        ))}
      </AvatarStack>
    </span>
  )
}

/** The saved job's team: its creator, then everyone with access. An emailed invite has none until they join. */
function JobTeam({ jobId }: { jobId: string }): ReactNode {
  const creatorId = useJob(jobId).data?.created_by
  const people = usePeople().data
  const rows = useJobMembers(jobId).data
  const team = useMemo(() => {
    const creator = people?.find((person) => person.id && person.id === creatorId) ?? null
    return headerTeam(creator, toAccessMembers(rows ?? [], creatorId))
  }, [people, rows, creatorId])
  return <JobTeamAvatars team={team} />
}

export { JobTeam, JobTeamAvatars }
