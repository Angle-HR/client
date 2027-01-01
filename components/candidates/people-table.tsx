'use client'

import Link from 'next/link'
import { type ReactElement, type ReactNode } from 'react'

import { StageChip } from '@/components/applications/stage-chip'
import { OtherApplicationsButton } from '@/components/candidates/other-applications'
import { TABLE_PINNED_CELL, TABLE_PINNED_EDGE, Table, TableCell, TableRow } from '@/components/ui'
import { daysAgo } from '@/lib/candidates/view'
import { formatDate } from '@/lib/dates'

import type { CandidateRow } from '@/lib/candidates/api'
import type { ApplicationRef } from '@/lib/candidates/links'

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
// The wireframe's 32/32/18/18 with room made for Location, down to what the longest stage and date need.
const STAGE_WIDTH = 'max(150px, 16%)'
const APPLIED_WIDTH = 'max(120px, 14%)'
const LOCATION_WIDTH = 'max(130px, 14%)'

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

interface PersonRowProps {
  row: CandidateRow
  hrefFor: (application: ApplicationRef) => string
  onOpen: (application: ApplicationRef, row: CandidateRow) => void
}

function PersonRow({ row, hrefFor, onOpen }: PersonRowProps): ReactElement {
  const href = hrefFor(row)
  return (
    <TableRow
      // Nothing here can be selected, so it says nothing about it.
      aria-selected={undefined}
      className="cursor-pointer"
      onClick={(event) => {
        // The name is a link and "+2" a button, and keep their own clicks. So does
        // that button's menu, which is drawn outside the row.
        const pressed = event.target as HTMLElement
        if (!event.currentTarget.contains(pressed) || pressed.closest('a, button')) return
        // As on a link: a new tab with ⌘ or Ctrl.
        if (event.metaKey || event.ctrlKey) window.open(href, '_blank', 'noopener')
        else onOpen(row, row)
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
          onClick={(event) => {
            // A plain click opens them here; ⌘, Ctrl and Shift stay the browser's.
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onOpen(row, row)
          }}
          className="min-w-0 truncate-cap py-[4px] text-trim-cap text-body-s font-medium text-text-primary"
        >
          {row.name}
        </Link>
      </div>
      <div role="cell" className={`flex h-full items-center gap-[4px] px-[12px] ${JOB}`}>
        <span className={cellText} title={row.jobTitle || undefined}>
          {row.jobTitle || NOTHING}
        </span>
        {row.otherApplications > 0 ? (
          <OtherApplicationsButton row={row} onOpen={(application) => onOpen(application, row)} />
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
      <TableCell
        width={LOCATION_WIDTH}
        text={<span title={row.location || undefined}>{row.location || NOTHING}</span>}
      />
    </TableRow>
  )
}

interface PeopleTableProps {
  rows: CandidateRow[]
  /** The address of someone's profile. */
  hrefFor: (application: ApplicationRef) => string
  /** Opens it: the row's own application, or one picked under its "+2". */
  onOpen: (application: ApplicationRef, row: CandidateRow) => void
}

/**
 * Everyone who has applied, one line each. Not in Figma: the job's candidates
 * table (9616:457301, 9598:455262) with this page's five columns and no
 * checkboxes. Its titles stay in view as the rows scroll, and the names as the
 * columns do.
 */
function PeopleTable({ rows, hrefFor, onOpen }: PeopleTableProps): ReactElement {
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
          <HeaderCell className="shrink-0 px-[12px]" width={LOCATION_WIDTH}>
            Location
          </HeaderCell>
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((row) => (
          <PersonRow key={row.applicationId} row={row} hrefFor={hrefFor} onOpen={onOpen} />
        ))}
      </div>
    </Table>
  )
}

export { PeopleTable }
export type { PeopleTableProps }
