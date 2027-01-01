'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type ReactElement, type ReactNode } from 'react'

import { StageChip } from '@/components/applications/stage-chip'
import { TABLE_PINNED_CELL, TABLE_PINNED_EDGE, Table, TableCell, TableRow } from '@/components/ui'
import { HoverTooltip } from '@/components/ui/tooltip'
import { daysAgo } from '@/lib/candidates/view'
import { formatDate } from '@/lib/dates'

import type { CandidateRow } from '@/lib/candidates/api'

/** Stands in for a value that is missing. Screen readers say so in words. */
const NOTHING = (
  <>
    <span aria-hidden="true">—</span>
    <span className="sr-only">Not given</span>
  </>
)

const cellText = 'text-trim-cap truncate-cap text-body-xs font-medium text-text-secondary'
const LEAD = 'w-(--table-lead-width) shrink-0'
const JOB = 'min-w-0 flex-1'
// The wireframe's 32/32/18/18, down to what the longest stage and date need.
const STAGE_WIDTH = 'max(150px, 18%)'
const APPLIED_WIDTH = 'max(120px, 18%)'

function HeaderCell({
  children,
  className = '',
  width,
}: {
  children: ReactNode
  className?: string
  width?: string
}): ReactElement {
  return (
    <span
      role="columnheader"
      style={width ? { width } : undefined}
      className={`flex h-full items-center pb-px ${className}`}
    >
      <span className={cellText}>{children}</span>
    </span>
  )
}

function PersonRow({ row, href }: { row: CandidateRow; href: string }): ReactElement {
  const router = useRouter()
  const others = row.otherApplications
  const alsoFor = row.otherJobs.length > 0 ? `Also applied for ${row.otherJobs.join(', ')}` : ''
  return (
    <TableRow
      // Nothing here can be selected, so it says nothing about it.
      aria-selected={undefined}
      className="cursor-pointer"
      onClick={(event) => {
        // The name is a link and keeps its own clicks.
        if ((event.target as HTMLElement).closest('a')) return
        // As on a link: a new tab with ⌘ or Ctrl.
        if (event.metaKey || event.ctrlKey) window.open(href, '_blank', 'noopener')
        else router.push(href)
      }}
    >
      <div
        role="cell"
        className={`flex h-full items-center pr-[12px] ${LEAD} ${TABLE_PINNED_CELL}`}
      >
        <Link
          href={href}
          prefetch={false}
          title={row.name}
          className="min-w-0 truncate-cap py-[4px] text-trim-cap text-body-s font-medium text-text-primary"
        >
          {row.name}
        </Link>
      </div>
      <div role="cell" className={`flex h-full items-center gap-[4px] px-[12px] ${JOB}`}>
        <span className={cellText} title={row.jobTitle || undefined}>
          {row.jobTitle || NOTHING}
        </span>
        {others > 0 ? (
          <span className="shrink-0 text-trim-cap text-body-xs font-medium text-text-tertiary">
            {alsoFor ? (
              <HoverTooltip label={alsoFor}>
                <span aria-hidden="true">+{others}</span>
              </HoverTooltip>
            ) : (
              <span aria-hidden="true">+{others}</span>
            )}
            <span className="sr-only">
              {alsoFor || `and ${others} other ${others === 1 ? 'application' : 'applications'}`}
            </span>
          </span>
        ) : null}
      </div>
      <TableCell width={STAGE_WIDTH}>
        {row.stage ? <StageChip {...row.stage} /> : <span className={cellText}>{NOTHING}</span>}
      </TableCell>
      <TableCell
        width={APPLIED_WIDTH}
        text={
          <span title={formatDate(row.submittedAt) || undefined}>
            {daysAgo(row.submittedAt) || NOTHING}
          </span>
        }
      />
    </TableRow>
  )
}

interface PeopleTableProps {
  rows: CandidateRow[]
  /** Where a row, and the link on its name, go. */
  hrefFor: (row: CandidateRow) => string
}

/**
 * Everyone who has applied, one line each. Not in Figma: the job's candidates
 * table (9616:457301, 9598:455262) with this page's four columns and no
 * checkboxes. Its titles stay in view as the rows scroll, and the names as the
 * columns do.
 */
function PeopleTable({ rows, hrefFor }: PeopleTableProps): ReactElement {
  return (
    <Table aria-label="Candidates" pinned="people">
      <div role="rowgroup" className="sticky top-0 z-[2] bg-bg-secondary">
        <div
          role="row"
          className="flex h-[32px] items-center gap-[2px] border-b border-border-transparent-light bg-bg-transparent-lighter px-[16px] [--table-row-pad:16px]"
        >
          <HeaderCell className={`${LEAD} ${TABLE_PINNED_CELL} pr-[12px] after:shadow-none!`}>
            Name
            <span aria-hidden="true" className={`${TABLE_PINNED_EDGE} bottom-0`} />
          </HeaderCell>
          <HeaderCell className={`px-[12px] ${JOB}`}>Job</HeaderCell>
          <HeaderCell className="shrink-0 px-[12px]" width={STAGE_WIDTH}>
            Stage
          </HeaderCell>
          <HeaderCell className="shrink-0 px-[12px]" width={APPLIED_WIDTH}>
            Applied
          </HeaderCell>
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((row) => (
          <PersonRow key={row.applicationId} row={row} href={hrefFor(row)} />
        ))}
      </div>
    </Table>
  )
}

export { PeopleTable }
export type { PeopleTableProps }
