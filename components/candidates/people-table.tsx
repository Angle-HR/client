'use client'

import Link from 'next/link'
import { useRef, type ReactElement, type ReactNode } from 'react'

import { RowMark } from '@/components/applications/candidates-table'
import { StageChip } from '@/components/applications/stage-chip'
import { OtherApplicationsButton } from '@/components/candidates/other-applications'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { toAnchor } from '@/components/jobs/floating'
import {
  Checkbox,
  TABLE_PINNED_CELL,
  TABLE_PINNED_EDGE,
  Table,
  TableCell,
  TableLeadCell,
  TableRow,
  Tag,
} from '@/components/ui'
import { daysAgo } from '@/lib/candidates/view'
import { formatDate } from '@/lib/dates'
import { selectClick } from '@/lib/selection'

import type { PointerMenu } from '@/components/applications/candidate-row-menu'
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

interface PersonRowProps extends Pick<
  PeopleTableProps,
  'hrefFor' | 'onOpen' | 'onMenu' | 'onCheck'
> {
  row: CandidateRow
  checked: boolean
  starred: boolean
  /** Their profile is open beside the list. */
  current: boolean
  menuOpen: boolean
}

function PersonRow({
  row,
  checked,
  starred,
  current,
  menuOpen,
  hrefFor,
  onOpen,
  onMenu,
  onCheck,
}: PersonRowProps): ReactElement {
  const href = hrefFor(row)
  const shiftHeld = useRef(false)
  return (
    <TableRow
      selected={checked}
      // The row open in the side panel keeps the hover fill, as in the job's table.
      // So does one whose menu is open, by its ··· button (TableRow).
      className={`cursor-pointer ${current && !checked ? 'bg-bg-transparent-light' : ''}`}
      aria-current={current || undefined}
      // The checkbox's change event doesn't carry Shift, so the click before it
      // notes it. Shift would also stretch the page's text selection to the click.
      onClickCapture={(event) => {
        shiftHeld.current = event.shiftKey
      }}
      onMouseDown={(event) => {
        if (event.shiftKey) event.preventDefault()
      }}
      onClick={(event) => {
        // Controls keep their own clicks. So does the menu of "+2", which is drawn outside the row.
        const pressed = event.target as HTMLElement
        if (!event.currentTarget.contains(pressed) || pressed.closest('a, button, input, label'))
          return
        // As in the job's table: Shift ticks the run from the last one, ⌘ or Ctrl just this one.
        const pick = selectClick(event)
        if (pick) onCheck(row.applicationId, pick)
        else onOpen(row, row)
      }}
      // As in the job's table, in place of the browser's menu; here on the name
      // too, which is a link only so that it can open in a new tab.
      onContextMenu={(event) => {
        if (!event.currentTarget.contains(event.target as HTMLElement)) return
        event.preventDefault()
        onMenu(row, {
          x: event.clientX,
          y: event.clientY,
          trigger: event.currentTarget.querySelector('a'),
        })
      }}
    >
      <TableLeadCell
        pinned
        width="lead"
        selected={checked}
        control={
          <Checkbox
            size={11}
            aria-label={`Select ${row.name}`}
            checked={checked}
            onChange={() => onCheck(row.applicationId, { range: shiftHeld.current })}
          />
        }
      >
        <span className="flex min-w-0 flex-1 items-center gap-[4px] pr-[12px]">
          <Link
            href={href}
            prefetch={false}
            title={row.name}
            onClick={(event) => {
              // ⌘, Ctrl and Alt stay the browser's: the name is how to open a new tab.
              if (event.metaKey || event.ctrlKey || event.altKey) return
              event.preventDefault()
              if (event.shiftKey) onCheck(row.applicationId, { range: true })
              else onOpen(row, row)
            }}
            className="min-w-0 truncate-cap py-[4px] text-trim-cap text-body-s font-medium text-text-primary"
          >
            {row.name}
          </Link>
          {row.isNew ? <Tag label="New" color="empty" size="xs" /> : null}
          {starred ? (
            <RowMark icon="star-solid" label="Starred" tint="text-text-tags-fuchsia" />
          ) : null}
          {row.followed ? (
            <RowMark icon="user-check-solid" label="Following" tint="text-text-tags-blue" />
          ) : null}
        </span>
      </TableLeadCell>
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
      <div role="cell" className="flex w-[32px] shrink-0 items-center justify-center">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          aria-label={`More actions for ${row.name}`}
          onClick={({ currentTarget, detail }) => {
            const anchor = toAnchor(currentTarget.getBoundingClientRect())
            onMenu(row, {
              x: anchor.left,
              y: anchor.bottom,
              button: { anchor, byKey: detail === 0 },
              trigger: currentTarget,
            })
          }}
          className="inline-flex items-center justify-center rounded-xs-4 p-[6px] text-text-secondary transition-colors hover:bg-bg-transparent-light hover:text-text-primary"
        >
          <DashboardIcon name="ellipsis-horizontal-solid" size={11} />
        </button>
      </div>
    </TableRow>
  )
}

interface PeopleTableProps {
  rows: CandidateRow[]
  /** The address of someone's profile. */
  hrefFor: (application: ApplicationRef) => string
  /** Opens it: the row's own application, or one picked under its "+2". */
  onOpen: (application: ApplicationRef, row: CandidateRow) => void
  /** A right-click on a row, or its ··· button: where, and what has the focus. */
  onMenu: (row: CandidateRow, at: Omit<PointerMenu, 'onClose'>) => void
  /** The row whose menu is open, and the one whose profile is, by application. */
  menuId?: string | null
  currentId?: string | null
  checked: ReadonlySet<string>
  starred: ReadonlySet<string>
  /** Ticks or unticks a row, or the run up to it from the last one. */
  onCheck: (id: string, options: { range: boolean }) => void
  /** The header's checkbox: `true` ticks every row shown, `false` unticks them all. */
  onCheckAll: (all: boolean) => void
  /** While rows are ticked: the selection bar, over the header's titles, so the rows never move. */
  selection?: ReactNode
}

/**
 * Everyone who has applied, one line each. Not in Figma: the job's candidates
 * table (9616:457301, 9598:455262) with this page's five columns. Its titles
 * stay in view as the rows scroll, and the names as the columns do. It has to
 * be in a size container: the selection bar takes its width from it.
 */
function PeopleTable({
  rows,
  hrefFor,
  onOpen,
  onMenu,
  menuId,
  currentId,
  checked,
  starred,
  onCheck,
  onCheckAll,
  selection,
}: PeopleTableProps): ReactElement {
  const anyChecked = rows.some((row) => checked.has(row.applicationId))
  const allChecked = anyChecked && rows.every((row) => checked.has(row.applicationId))
  const titles = selection ? 'opacity-0' : ''
  return (
    <Table aria-label="Candidates" pinned="people">
      {selection ? (
        // As in the job's table: after the header's checkbox, which stays
        // clickable, and 31px, so it centres on the titles above the row's line.
        // On a phone the actions don't fit, so they scroll sideways in the slot.
        <div
          role="presentation"
          className="sticky top-0 left-[37px] z-[3] -mb-[31px] ml-[37px] h-[31px] w-fit max-w-[calc(100cqw-37px)] self-start overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {selection}
        </div>
      ) : null}
      <div role="rowgroup" className="sticky top-0 z-[2] bg-bg-secondary">
        <div
          role="row"
          className="group/table-head flex h-[32px] items-center gap-[2px] border-b border-border-transparent-light bg-bg-transparent-lighter px-[16px] [--table-row-pad:16px]"
        >
          <span
            role="columnheader"
            className={`flex h-full items-center gap-[4px] pr-[12px] pb-px after:shadow-none! ${LEAD} ${TABLE_PINNED_CELL}`}
          >
            {/* Shown on hover, as a row's is, and while any row is ticked. */}
            <span
              className={`inline-flex shrink-0 transition-opacity duration-[50ms] ease-figma-out group-hover/table-head:duration-[20ms] group-hover/table-head:ease-figma-in ${anyChecked ? 'opacity-100' : 'opacity-0 group-hover/table-head:opacity-100 has-focus-visible:opacity-100'}`}
            >
              <Checkbox
                size={11}
                aria-label={allChecked ? 'Clear selection' : 'Select all candidates'}
                checked={allChecked ? true : anyChecked ? 'indeterminate' : false}
                // Part-ticked ticks the rest; ticked unticks them all.
                onChange={() => onCheckAll(!allChecked)}
              />
            </span>
            <span className={`${cellText} ${titles}`}>Name</span>
            {/* The selection bar runs across the column's edge, so no line there. */}
            {selection ? null : (
              <span aria-hidden="true" className={`${TABLE_PINNED_EDGE} bottom-0`} />
            )}
          </span>
          <HeaderCell className={`px-[12px] ${JOB} ${titles}`}>Job</HeaderCell>
          <HeaderCell className={`shrink-0 px-[12px] ${titles}`} width={STAGE_WIDTH}>
            Stage
          </HeaderCell>
          <HeaderCell className={`shrink-0 px-[12px] ${titles}`} width={APPLIED_WIDTH}>
            Applied
          </HeaderCell>
          <HeaderCell className={`shrink-0 px-[12px] ${titles}`} width={LOCATION_WIDTH}>
            Location
          </HeaderCell>
          <span role="columnheader" className="w-[32px] shrink-0">
            <span className="sr-only">Actions</span>
          </span>
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((row) => (
          <PersonRow
            key={row.applicationId}
            row={row}
            checked={checked.has(row.applicationId)}
            starred={starred.has(row.applicationId)}
            current={row.applicationId === currentId}
            menuOpen={row.applicationId === menuId}
            hrefFor={hrefFor}
            onOpen={onOpen}
            onMenu={onMenu}
            onCheck={onCheck}
          />
        ))}
      </div>
    </Table>
  )
}

export { PeopleTable }
export type { PeopleTableProps }
