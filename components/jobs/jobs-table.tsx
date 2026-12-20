'use client'

import { useRef, useState } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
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

import type { Job, JobManager, JobStatus } from '@/lib/jobs/types'

/**
 * The list view of the jobs page: one collapsible group per status, with the
 * column labels riding on the first group's header. Built from the design
 * system's Table (components/ui/table, Figma Table/Job-Title 6970:149719 and
 * Table/Jobs-Item 6970:150550).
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
  /** Opens the job's candidates. A click anywhere on the row does this. */
  onOpenJob: OpenJob
  /** Everyone who could manage a job, offered by the Managed by chip. */
  people?: ReadonlyArray<JobManager>
  /** Someone picked from a job's Managed by list. Without it the chip is plain. */
  onAddManager?: AddManager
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
        if (event.shiftKey) onSelect(job.id, { range: true })
        else onOpenJob(job.id)
      }}
      // A right-click, or a two-finger click on a trackpad, opens the row's
      // ··· menu at the pointer in place of the browser's. Links keep theirs.
      onContextMenu={(event) => {
        if ((event.target as HTMLElement).closest('a, input')) return
        event.preventDefault()
        onOpenMenu(job.id, new DOMRect(event.clientX, event.clientY, 0, 0), true)
      }}
      className="cursor-pointer"
    >
      <TableLeadCell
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
          onClick={(event) =>
            event.shiftKey ? onSelect(job.id, { range: true }) : onOpenJob(job.id)
          }
        >
          {job.title}
        </TableTitle>
      </TableLeadCell>
      <TableCell>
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
        {onAddManager && job.managers.length > 0 ? (
          <ManagersPicker
            managers={job.managers}
            people={people}
            creatorId={job.createdBy.id}
            onAdd={(person) => onAddManager(job.id, person)}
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

function JobsTable({
  groups,
  selectedIds,
  menuJobId,
  onSelect,
  onOpenMenu,
  onOpenJob,
  people = [],
  onAddManager,
}: JobsTableProps) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<JobStatus>>(new Set())

  function toggleGroup(status: JobStatus) {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(status)) next.delete(status)
      else next.add(status)
      return next
    })
  }

  return (
    // Not in Figma: below 900px the table keeps its width and scrolls sideways.
    <Table aria-label="Jobs" className="min-w-[900px]">
      {groups.map((group, index) => {
        const isCollapsed = collapsed.has(group.status)
        return (
          <TableGroup key={group.status}>
            <TableGroupHeader
              type={group.status}
              label={JOB_STATUS_META[group.status].label}
              count={group.jobs.length}
              collapsed={isCollapsed}
              columns={index === 0 ? <TableColumnLabels columns={TABLE_COLUMNS.jobs} /> : null}
              onToggle={() => toggleGroup(group.status)}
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
                  />
                ))}
          </TableGroup>
        )
      })}
    </Table>
  )
}

export { JobsTable }
export type { AddManager, JobGroup, JobsTableProps, OpenJob, OpenJobMenu, SelectJob }
