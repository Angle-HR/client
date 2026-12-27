'use client'

import { useState } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { PublicQuery } from '@/components/public-query'
import { Checkbox, InputSelection, TextButton } from '@/components/ui'
import {
  NO_FILTERS,
  employmentOptions,
  filterRoles,
  groupRolesByTeam,
  hasActiveFilters,
  locationOptions,
  teamOptions,
} from '@/lib/careers/filters'
import { useCareersPage } from '@/lib/queries'

import { CareersRoleList } from './careers-role-list'
import { CompanyMark } from './company-mark'

import type { CareersFilters } from '@/lib/careers/filters'
import type { CareersPage, CareersRole } from '@/lib/careers/types'

interface CareersBoardProps {
  slug: string
}

/** Field width at desktop; the filter fields stack at phone width. */
const FIELD = 'w-full md:w-[260px]'

function toList(value: string | string[]): string[] {
  return Array.isArray(value) ? value : value ? [value] : []
}

/**
 * The public careers page: company header, about text, and the open roles
 * with filters (the design draws no search box). Figma: 9346:561510 (default), 9346:561540
 * (Location open), 9346:561580 (no results), 9346:561611 (filtered).
 */
function CareersBoard({ slug }: CareersBoardProps): React.ReactElement {
  const query = useCareersPage(slug)
  return (
    <PublicQuery
      query={query}
      noun="careers page"
      missing={{
        title: 'This careers page isn’t available',
        detail: 'The link may be wrong, or the page may have been taken down.',
      }}
      className="mx-auto w-full max-w-[800px] px-[16px] py-[32px]"
    >
      {(page) => <CareersPageView slug={slug} page={page} />}
    </PublicQuery>
  )
}

function CareersPageView({ slug, page }: { slug: string; page: CareersPage }): React.ReactElement {
  const [filters, setFilters] = useState<CareersFilters>(NO_FILTERS)

  const roles: CareersRole[] = page.roles
  const shown = filterRoles(roles, filters)
  const groups = groupRolesByTeam(shown)
  const hidden = roles.length - shown.length

  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col pt-[32px] pb-[48px]">
      <header className="flex items-center justify-center gap-[4px] px-[16px] py-[12px]">
        <CompanyMark name={page.company.name} logo={page.company.logo} size={24} />
        <h1 className="min-w-0 text-[20.9px] leading-[33.1px] font-semibold text-trim-cap-lines [overflow-wrap:anywhere] text-text-primary">
          {page.company.name}
        </h1>
      </header>

      <div className="flex flex-col pt-[12px]">
        {page.company.about ? (
          <section className="px-[16px] py-[32px] md:px-[32px]">
            <p className="text-[14px] leading-[26.5px] tracking-[0.2px] text-trim-cap-lines [overflow-wrap:anywhere] text-text-primary">
              {page.company.about}
            </p>
          </section>
        ) : null}

        {/* Every open role, whatever the filters hide, as Figma's filtered frames count them. */}
        <h2 className="flex items-baseline gap-[4px] px-[16px] py-[32px] font-semibold md:px-[32px]">
          <span className="text-[18.6px] text-trim-cap text-text-primary">Open roles</span>
          <span className="text-[14px] text-trim-cap text-text-secondary">({roles.length})</span>
        </h2>

        {roles.length === 0 ? (
          // Not in Figma, which always has roles.
          <p className="px-[16px] pb-[32px] text-[14px] text-text-secondary md:px-[32px]">
            There are no open roles right now.
          </p>
        ) : (
          <>
            <section
              aria-label="Filter roles"
              className="flex flex-col gap-[20px] px-[16px] py-[32px] md:px-[32px]"
            >
              <div className="flex flex-col gap-[20px] md:flex-row md:flex-wrap md:gap-x-[16px]">
                <InputSelection
                  label="Location"
                  showLabel={false}
                  showHelper={false}
                  placeholder="Location"
                  multiple
                  listSearchPlaceholder="Search"
                  options={locationOptions(roles).map((value) => ({ value, label: value }))}
                  value={filters.locations}
                  onChange={(value) => setFilters({ ...filters, locations: toList(value) })}
                  className={FIELD}
                />
                <InputSelection
                  label="Team"
                  showLabel={false}
                  showHelper={false}
                  placeholder="Team"
                  options={teamOptions(roles).map((value) => ({ value, label: value }))}
                  value={filters.team}
                  onChange={(value) => setFilters({ ...filters, team: toList(value)[0] ?? '' })}
                  className={FIELD}
                />
                <InputSelection
                  label="Employment type"
                  showLabel={false}
                  showHelper={false}
                  placeholder="Employment type"
                  multiple
                  listSearchPlaceholder="Search"
                  options={employmentOptions(roles).map((value) => ({ value, label: value }))}
                  value={filters.employmentTypes}
                  onChange={(value) =>
                    setFilters({
                      ...filters,
                      employmentTypes: toList(value) as CareersFilters['employmentTypes'],
                    })
                  }
                  className={FIELD}
                />
                <div className="flex h-[32px] items-end md:w-[260px]">
                  <Checkbox
                    label="Remote only"
                    textPosition="right"
                    checked={filters.remoteOnly}
                    onChange={(event) =>
                      setFilters({ ...filters, remoteOnly: event.target.checked })
                    }
                  />
                </div>
              </div>

              {hasActiveFilters(filters) ? (
                <TextButton
                  size="sm"
                  underline="never"
                  wrapped
                  iconLeft={<DashboardIcon name="x-mark-outline" size={10} />}
                  onClick={() => setFilters(NO_FILTERS)}
                  className="self-start"
                >
                  Clear filters
                </TextButton>
              ) : null}
            </section>

            <CareersRoleList
              slug={slug}
              groups={groups}
              hidden={hidden}
              onClear={() => setFilters(NO_FILTERS)}
            />
          </>
        )}
      </div>
    </div>
  )
}

export { CareersBoard }
export type { CareersBoardProps }
