'use client'

import { NoMatches } from '@/components/dashboard/no-matches'

import type { RoleGroup } from '@/lib/careers/filters'
import type { CareersRole } from '@/lib/careers/types'

interface CareersRoleListProps {
  slug: string
  groups: RoleGroup[]
  /** Roles the filters hide; shown in the empty state. */
  hidden: number
  onClear: () => void
}

/** Team, country, workplace and employment type, dot-separated; missing parts are left out. */
function roleMeta(role: CareersRole): string {
  return [role.team, role.location, role.workplace, role.employmentType]
    .filter((part): part is string => Boolean(part))
    .join(' • ')
}

/**
 * Figma: List Item/Prod (9312:558417), 65px on one line, with its Hover fill.
 * Roles grouped under their team, or the empty state when the filters hide every role.
 * Not in Figma: roles with no team go under "Other roles", or under no heading when none has a team.
 */
function CareersRoleList({
  slug,
  groups,
  hidden,
  onClear,
}: CareersRoleListProps): React.ReactElement {
  if (groups.length === 0) {
    return (
      <div className="flex flex-col p-[16px]">
        <NoMatches noun="job" hidden={hidden} onClear={onClear} />
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      {groups.map((group) => (
        <section key={group.team} className="flex flex-col gap-[10px] py-[16px] md:px-[16px]">
          {group.team || groups.length > 1 ? (
            <h3 className="flex items-baseline gap-[4px] p-[16px] font-semibold">
              <span className="min-w-0 text-[15.9px] leading-[24px] text-trim-cap-lines [overflow-wrap:anywhere] text-text-primary">
                {group.team || 'Other roles'}
              </span>
              <span className="text-[14px] text-trim-cap text-text-secondary">
                ({group.roles.length})
              </span>
            </h3>
          ) : null}
          <ul className="flex flex-col gap-[10px]">
            {group.roles.map((role) => (
              <li key={role.id}>
                <a
                  href={`/company/${slug}/jobs/${role.id}`}
                  className="flex flex-col gap-[14px] rounded-[14px] [overflow-wrap:anywhere] px-[16px] pt-[15px] pb-[16px] transition-[background-color] duration-100 ease-figma-out hover:bg-bg-transparent-light focus-visible:bg-bg-transparent-light focus-visible:outline-none"
                >
                  <span className="text-[14px] leading-[21px] font-medium text-trim-cap-lines text-text-primary">
                    {role.title}
                  </span>
                  <span className="text-[13.8px] leading-[21px] text-trim-cap-lines text-text-secondary">
                    {roleMeta(role)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export { CareersRoleList }
