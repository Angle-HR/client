'use client'

import { type ReactElement } from 'react'

import { CandidateLinks } from '@/components/applications/candidate-links'
import { CandidateRowMenu } from '@/components/applications/candidate-row-menu'
import { StageChip } from '@/components/applications/stage-chip'
import { TagPill } from '@/components/applications/tag-pill'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Checkbox, TableLeadCell, TableRow, TableTitle } from '@/components/ui'
import { findStage } from '@/lib/applications/stages'
import { marketName } from '@/lib/markets'

import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage, Tag } from '@/lib/applications/pipeline'

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : DATE.format(date)
}

const cellText = 'text-body-xs leading-19_2 font-medium text-text-secondary'

/**
 * Column widths from the design (ATS/Candidate table). Experience, Company and
 * Link come from list fields only the local mock sends so far; a row without
 * them leaves the cell empty.
 */
const COLUMNS = [
  { label: 'Candidate', className: 'min-w-[261px] flex-1' },
  { label: 'Stage', className: 'w-[124px]' },
  { label: 'Applied on', className: 'w-[110px]' },
  { label: 'Location', className: 'w-[130px]' },
  { label: 'Experience', className: 'w-[140px]' },
  { label: 'Company', className: 'w-[100px]' },
  { label: 'Link', className: 'w-[120px]' },
] as const

interface CandidatesTableProps {
  rows: Applicant[]
  stages: ReadonlyArray<PipelineStage>
  tags: ReadonlyArray<Tag>
  selectedId: string | null
  /** The rows ticked for a bulk move. */
  checked: ReadonlySet<string>
  onCheck: (id: string, checked: boolean) => void
  onOpen: (id: string, tab?: 'communications' | 'notes', action?: 'compose' | 'schedule') => void
  /** A stage picked from a row's menu. */
  onPick: (row: Applicant, stage: PipelineStage) => void
  onToggleFollow: (row: Applicant) => void
  onDownloadCv: (row: Applicant) => void
  /** Whether the signed-in person may move or disqualify this job's applications. */
  canDecide: boolean
}

/** The applicants of the job: one row each, and a click on a row opens its overview. */
function CandidatesTable({
  rows,
  stages,
  tags,
  selectedId,
  checked,
  onCheck,
  onOpen,
  onPick,
  onToggleFollow,
  onDownloadCv,
  canDecide,
}: CandidatesTableProps): ReactElement {
  return (
    <div role="table" aria-label="Candidates" className="flex min-w-[1055px] flex-col">
      {/* Figma Table/Candidates-Title (9616:457301): 32px, a line under it only. */}
      <div
        role="row"
        className="flex h-[32px] items-center gap-[2px] border-b border-border-transparent-light bg-bg-transparent-lighter px-[12px]"
      >
        {/* Figma: 2px in, a 10px chevron at 0% opacity, then the label 8px on,
            so "Candidate" starts 32px in, over the names. No checkbox. */}
        <span
          role="columnheader"
          className={`${COLUMNS[0].className} flex shrink-0 items-center gap-[8px] px-[2px] ${cellText}`}
        >
          <span aria-hidden className="size-[10px] shrink-0" />
          {COLUMNS[0].label}
        </span>
        {COLUMNS.slice(1).map((column) => (
          <span
            key={column.label}
            role="columnheader"
            className={`${column.className} shrink-0 px-[12px] ${cellText}`}
          >
            {column.label}
          </span>
        ))}
        <span role="columnheader" className="flex w-[32px] shrink-0 justify-center">
          <DashboardIcon name="ellipsis-horizontal-solid" size={11} />
        </span>
      </div>
      {rows.map((row) => {
        const stage = findStage(stages, row.stageId)
        const isChecked = checked.has(row.id)
        const rowTags = tags.filter((tag) => row.tagIds.includes(tag.id))
        const open = row.id === selectedId
        const name = row.name || row.email
        return (
          // Figma Table/Candidates-Item, List (9598:455262): hover and ticked
          // fills, and the checkbox only on hover or when ticked.
          <TableRow
            key={row.id}
            layout="candidates"
            selected={isChecked}
            onClick={(event) => {
              // Controls inside the row keep their own clicks.
              if ((event.target as HTMLElement).closest('button, a, input, label')) return
              onOpen(row.id)
            }}
            // Not in Figma: the row open in the side panel keeps the hover fill.
            className={`cursor-pointer ${open && !isChecked ? 'bg-bg-transparent-light' : ''}`}
            aria-current={open || undefined}
          >
            <TableLeadCell
              selected={isChecked}
              control={
                <Checkbox
                  size={11}
                  aria-label={`Select ${name}`}
                  checked={isChecked}
                  onChange={(event) => onCheck(row.id, event.target.checked)}
                />
              }
            >
              <TableTitle width="hug" onClick={() => onOpen(row.id)}>
                {name}
              </TableTitle>
              {row.isNew ? (
                <span className="shrink-0 rounded-xs-4 bg-bg-avatar-blue px-[4px] text-caption-m leading-17_6 text-text-avatar-blue">
                  New
                </span>
              ) : null}
              {row.followed ? (
                <span className="inline-flex shrink-0 text-text-secondary" title="Following">
                  <DashboardIcon name="star-solid" size={10} />
                </span>
              ) : null}
              {rowTags.slice(0, 2).map((tag) => (
                <TagPill key={tag.id} tag={tag} />
              ))}
              {rowTags.length > 2 ? (
                <span className="shrink-0 text-caption-m text-text-secondary">
                  +{rowTags.length - 2}
                </span>
              ) : null}
            </TableLeadCell>
            <div role="cell" className="flex w-[124px] shrink-0 items-center px-[10px]">
              {stage ? <StageChip kind={stage.kind} name={stage.name} /> : null}
            </div>
            <div role="cell" className={`w-[110px] shrink-0 px-[12px] ${cellText}`}>
              {formatDate(row.submittedAt)}
            </div>
            <div role="cell" className={`w-[130px] shrink-0 truncate px-[12px] ${cellText}`}>
              {row.country ? marketName(row.country) : null}
            </div>
            <div role="cell" className={`w-[140px] shrink-0 truncate px-[12px] ${cellText}`}>
              {row.experience}
            </div>
            <div role="cell" className={`w-[100px] shrink-0 truncate px-[12px] ${cellText}`}>
              {row.company}
            </div>
            {/* Figma Table/Link-item: 12px in each side. */}
            <div role="cell" className="flex w-[120px] shrink-0 items-center px-[12px]">
              <CandidateLinks links={row.links} name={name} />
            </div>
            <div role="cell" className="flex w-[32px] shrink-0 items-center justify-center">
              <CandidateRowMenu
                row={row}
                stages={stages}
                onView={() => onOpen(row.id)}
                onPick={(stage) => onPick(row, stage)}
                onAddNote={() => onOpen(row.id, 'notes')}
                onCompose={() => onOpen(row.id, 'communications', 'compose')}
                onSchedule={() => onOpen(row.id, 'communications', 'schedule')}
                onToggleFollow={() => onToggleFollow(row)}
                onDownloadCv={() => onDownloadCv(row)}
                canDecide={canDecide}
              />
            </div>
          </TableRow>
        )
      })}
    </div>
  )
}

export { CandidatesTable, formatDate }
export type { CandidatesTableProps }
