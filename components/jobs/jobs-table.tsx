'use client'

import { useRef, useState, type CSSProperties } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { useBoardDrag } from '@/components/jobs/board-drag'
import { JOB_STATUS_META, formatPostedDate, dotted } from '@/components/jobs/job-status'
import { ManagersChip } from '@/components/jobs/managers-chip'
import { ManagersPicker } from '@/components/jobs/managers-picker'
import {
  Checkbox,
  Chip,
  TABLE_COLUMNS,
  Table,
  TableActionCell,
  TableCell,
  TableColumnLabels,
  TableGroup,
  TableGroupHeader,
  TableLeadCell,
  TableMoreButton,
  TableRow,
  TableTitle,
} from '@/components/ui'
import { takesJobs } from '@/lib/jobs/actions'
import { selectClick } from '@/lib/selection'

import type { Job, JobManager, JobStatus } from '@/lib/jobs/types'

/**
 * The list view of the jobs page: one collapsible group per status, with the
 * column labels riding on the first group's header. Built from the design
 * system's Table (components/ui/table, Figma Table/Job-Title 6970:149719 and
 * Table/Jobs-Item 6970:150550).
 *
 * Not in Figma (the user's call, 20 Dec, after Linear): a row can be dragged
 * to another group to change its status. A small pill with the status glyph
 * and title follows the pointer; dragging a ticked row takes every ticked job
 * ("3 jobs"). The group under the pointer takes its status tint, as a board
 * column does in Figma's "On drag to the destination", and keeps it after the
 * drop until the pointer leaves. Where the job lands in the group is set by
 * the list's order, as on the board.
 */

interface JobGroup {
  status: JobStatus
  jobs: Job[]
}

/** `range` is true when Shift was held, to extend from the last selection. */
type SelectJob = (jobId: string, options: { range: boolean }) => void

/** Opens the row's action menu, anchored to the button that was pressed. */
/** `atPoint`: opened by a right-click, so the anchor is the pointer. */
type OpenJobMenu = (jobId: string, anchor: DOMRect, atPoint?: boolean) => void

type OpenJob = (jobId: string) => void

interface JobsTableProps {
  groups: JobGroup[]
  selectedIds: ReadonlySet<string>
  /** The job whose menu is open, so its trigger can show as pressed. */
  menuJobId: string | null
  onSelect: SelectJob
  onOpenMenu: OpenJobMenu
  /** Opens the job's candidates, or a draft's form. A click anywhere on the row does this. */
  onOpenJob: OpenJob
  /** Everyone who could manage a job, offered by the Managed by chip. */
  people?: ReadonlyArray<JobManager>
  /** Someone picked from a job's Managed by list. Without it the chip is plain. */
  onAddManager?: AddManager
  /** Someone unticked in a job's Managed by list. */
  onRemoveManager?: AddManager
  /** "Invite new team members" picked in a job's Managed by list. */
  onInvite?: (jobId: string) => void
  /** Rows dropped on another group. Unset, rows can't be dragged. */
  onMoveJobs?: (jobIds: string[], status: JobStatus) => void
}

type AddManager = (jobId: string, person: JobManager) => void

interface JobRowProps {
  job: Job
  selected: boolean
  menuOpen: boolean
  onSelect: SelectJob
  onOpenMenu: OpenJobMenu
  onOpenJob: OpenJob
  people: ReadonlyArray<JobManager>
  onAddManager?: AddManager
  onRemoveManager?: AddManager
  onInvite?: (jobId: string) => void
  drag?: RowDrag
}

type RowDrag = ReturnType<ReturnType<typeof useBoardDrag>['cardProps']>

/** The copy that follows the pointer while rows are dragged (after Linear; not in Figma). */
function JobDragPill({ job, count }: { job: Job; count: number }) {
  const meta = JOB_STATUS_META[job.status]
  return (
    <div className="flex h-[32px] max-w-[320px] items-center gap-[6px] rounded-lg-10 bg-bg-primary px-[10px] shadow-md outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium">
      <span className={`inline-flex shrink-0 ${meta.iconClass}`}>
        <DashboardIcon name={meta.icon} size={14} />
      </span>
      <span className="truncate text-body-s leading-19_5 font-medium text-text-primary">
        {count > 1 ? `${count} jobs` : job.title}
      </span>
    </div>
  )
}

const [managedBy, location, totalApplicants, newApplicants, datePosted] = TABLE_COLUMNS.jobs

function JobRow({
  job,
  selected,
  menuOpen,
  onSelect,
  onOpenMenu,
  onOpenJob,
  people,
  onAddManager,
  onRemoveManager,
  onInvite,
  drag,
}: JobRowProps) {
  // The checkbox's change event does not carry modifier keys, so the click
  // that precedes it records whether Shift was down.
  const shiftHeld = useRef(false)

  return (
    <TableRow
      selected={selected}
      // Shift would also stretch the page's text selection to the click.
      onMouseDown={(event) => {
        if (event.shiftKey) event.preventDefault()
      }}
      onClick={(event) => {
        // Checkboxes, menus and links on the row keep their own clicks.
        if ((event.target as HTMLElement).closest('button, input, label, a')) return
        // Shift-click ticks the run from the last ticked job to this one.
        const pick = selectClick(event)
        if (pick) onSelect(job.id, pick)
        else onOpenJob(job.id)
      }}
      // A right-click, or a two-finger click on a trackpad, opens the row's
      // ··· menu at the pointer in place of the browser's. Links keep theirs.
      onContextMenu={(event) => {
        if ((event.target as HTMLElement).closest('a, input')) return
        event.preventDefault()
        onOpenMenu(job.id, new DOMRect(event.clientX, event.clientY, 0, 0), true)
      }}
      {...drag}
      // Dragging the row would otherwise select its text.
      className={`cursor-pointer ${drag ? 'select-none' : ''}`}
    >
      <TableLeadCell
        pinned
        width="lead"
        selected={selected}
        control={
          <span
            className="inline-flex"
            onClickCapture={(event) => {
              shiftHeld.current = event.shiftKey
            }}
          >
            <Checkbox
              size={11}
              checked={selected}
              onChange={() => onSelect(job.id, { range: shiftHeld.current })}
              aria-label={`Select ${job.title}`}
            />
          </span>
        }
      >
        <TableTitle
          onClick={(event) => {
            const pick = selectClick(event)
            if (pick) onSelect(job.id, pick)
            else onOpenJob(job.id)
          }}
        >
          {job.title}
        </TableTitle>
      </TableLeadCell>
      <TableCell fill>
        <Chip
          tone="secondary"
          label={dotted(job.department, job.employmentType)}
          icon={
            <span className="inline-flex text-text-tertiary">
              <DashboardIcon name="user-group-solid" size={12} />
            </span>
          }
        />
      </TableCell>
      <TableCell width={managedBy.width}>
        {onAddManager ? (
          <ManagersPicker
            managers={job.managers}
            people={people}
            creatorId={job.createdBy.id}
            onAdd={(person) => onAddManager(job.id, person)}
            onRemove={onRemoveManager ? (person) => onRemoveManager(job.id, person) : undefined}
            onInvite={() => onInvite?.(job.id)}
          />
        ) : (
          <ManagersChip managers={job.managers} />
        )}
      </TableCell>
      <TableCell width={location.width} text={dotted(job.location, job.workplace)} />
      <TableCell width={totalApplicants.width} text={job.totalApplicants} />
      <TableCell width={newApplicants.width} text={job.newApplicants} />
      <TableCell width={datePosted.width} text={formatPostedDate(job.postedAt)} />
      <TableActionCell>
        <TableMoreButton
          label={`More actions for ${job.title}`}
          open={menuOpen}
          onOpen={(anchor) => onOpenMenu(job.id, anchor)}
        />
      </TableActionCell>
    </TableRow>
  )
}

/** The wash behind a group's rows, for their pinned cells (TABLE_PINNED_CELL). */
const tint = (colour: string) => ({ '--table-tint': colour }) as CSSProperties

function JobsTable({
  groups,
  selectedIds,
  menuJobId,
  onSelect,
  onOpenMenu,
  onOpenJob,
  people = [],
  onAddManager,
  onRemoveManager,
  onInvite,
  onMoveJobs,
}: JobsTableProps) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<JobStatus>>(new Set())
  // A ticked row brings the other ticked jobs with it.
  const movingIds = (jobId: string) =>
    selectedIds.has(jobId) && selectedIds.size > 1 ? [...selectedIds] : [jobId]
  const board = useBoardDrag({
    onDrop: (jobId, status) => onMoveJobs?.(movingIds(jobId), status as JobStatus),
    canDrop: takesJobs,
    enabled: Boolean(onMoveJobs),
    // The pointer sits 16px into the pill, level with its middle.
    grabAt: { x: 16, y: 16 },
    fitContent: true,
  })
  const lifted = board.liftedId
    ? groups.flatMap((group) => group.jobs).find((job) => job.id === board.liftedId)
    : undefined

  function toggleGroup(status: JobStatus) {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(status)) next.delete(status)
      else next.add(status)
      return next
    })
  }

  return (
    // Not in Figma (the user's call, 22 Dec): in a narrow window the table scrolls
    // sideways and the titles stay in place, as the candidates' names do.
    <Table aria-label="Jobs" pinned="jobs">
      {groups.map((group, index) => {
        const isCollapsed = collapsed.has(group.status)
        const active = board.over === group.status || board.landed === group.status
        return (
          <TableGroup
            key={group.status}
            {...(onMoveJobs ? board.columnProps(group.status) : {})}
            // The same wash for the pinned titles, which paint their own background.
            style={active ? tint(`var(--bg-table-${group.status})`) : undefined}
            className={`flex flex-col transition-colors ${active ? JOB_STATUS_META[group.status].tintClass : ''}`}
          >
            <TableGroupHeader
              pinned
              type={group.status}
              label={JOB_STATUS_META[group.status].label}
              count={group.jobs.length}
              collapsed={isCollapsed}
              columns={index === 0 ? <TableColumnLabels columns={TABLE_COLUMNS.jobs} /> : null}
              onToggle={() => toggleGroup(group.status)}
              // Held over or just dropped on: the header in its Hover tint.
              state={active ? 'hover' : undefined}
            />
            {isCollapsed
              ? null
              : group.jobs.map((job) => (
                  <JobRow
                    key={job.id}
                    job={job}
                    selected={selectedIds.has(job.id)}
                    menuOpen={menuJobId === job.id}
                    onSelect={onSelect}
                    onOpenMenu={onOpenMenu}
                    onOpenJob={onOpenJob}
                    people={people}
                    onAddManager={onAddManager}
                    onRemoveManager={onRemoveManager}
                    onInvite={onInvite}
                    drag={onMoveJobs ? board.cardProps(job.id, group.status) : undefined}
                  />
                ))}
          </TableGroup>
        )
      })}
      {board.renderLayer(
        lifted ? <JobDragPill job={lifted} count={movingIds(lifted.id).length} /> : null,
      )}
    </Table>
  )
}

export { JobsTable }
export type { AddManager, JobGroup, JobsTableProps, OpenJob, OpenJobMenu, SelectJob }
