import type { Job, JobStatus } from './types'

/**
 * Rules for acting on jobs, lifted from the designer's frames and dev notes so
 * the list, the board, the menus and the toolbar all agree.
 */

/** Group and column order, per the dev note on the job table. */
const JOB_STATUS_ORDER: JobStatus[] = ['open', 'paused', 'draft', 'closed', 'archived']

/**
 * Which statuses a job in a given status can move to. Not simply "every other
 * status": closed and draft jobs cannot be paused, and archived jobs cannot go
 * straight to paused either. Figma: the "muselection state" frame
 * (7964:212845), except that nothing moves to draft (the user's call, 27 Dec;
 * Figma offers it). A draft can be rewritten and deleted, so a job people have
 * applied to could change under them; the API refuses it for closed and
 * archived jobs already. A draft only becomes open, by publishing it: the API
 * refuses to close or archive one.
 */
const STATUS_TARGETS: Record<JobStatus, JobStatus[]> = {
  open: ['paused', 'closed', 'archived'],
  paused: ['open', 'closed', 'archived'],
  closed: ['open', 'archived'],
  draft: ['open'],
  archived: ['open', 'closed'],
}

/** Menu order for status lists, which differs from the table's group order. */
const STATUS_MENU_ORDER: JobStatus[] = ['open', 'paused', 'closed', 'archived']

/**
 * Whether a job can be dropped on a status's group or column: any but Draft,
 * and only Open for a draft, which shows its Publish step.
 */
const takesJobs = (status: string, from: string) =>
  status !== 'draft' && (from !== 'draft' || status === 'open')

/**
 * The statuses offered for a selection. A selection within one status gets
 * that status's targets; a selection spanning several gets every status but draft.
 */
function statusTargets(jobs: Pick<Job, 'status'>[]): JobStatus[] {
  const statuses = new Set(jobs.map((job) => job.status))
  if (statuses.size !== 1) return STATUS_MENU_ORDER
  const [only] = statuses
  return only ? STATUS_TARGETS[only] : STATUS_MENU_ORDER
}

/**
 * Whether every one of these jobs is a draft. Drafts aren't offered Change
 * status, Copy link or Export (the user's call, 27 Dec; not in Figma): the API
 * refuses to close or archive one, Open would publish it without the publish
 * step's checks on screen, and it has no public link yet.
 */
function allDrafts(jobs: Pick<Job, 'status'>[]): boolean {
  return jobs.length > 0 && jobs.every((job) => job.status === 'draft')
}

const SINGLE_TOAST: Record<JobStatus, string> = {
  open: 'Job reopened',
  paused: 'Job paused',
  closed: 'Job closed',
  draft: 'Moved to draft',
  archived: 'Archived',
}

const MULTI_TOAST: Record<JobStatus, string> = {
  open: 'reopened',
  paused: 'paused',
  closed: 'closed',
  draft: 'moved to draft',
  archived: 'archived',
}

/** Toast copy after a status change, e.g. "Job reopened" or "3 jobs paused". */
function statusChangeMessage(status: JobStatus, count: number): string {
  return count === 1 ? SINGLE_TOAST[status] : `${count} jobs ${MULTI_TOAST[status]}`
}

/**
 * Search matches a job's title or department. Title matches rank above
 * department-only matches, per the dev note on the search field.
 */
function searchJobs(jobs: Job[], query: string): Job[] {
  const term = query.trim().toLowerCase()
  if (!term) return jobs
  const inTitle = jobs.filter((job) => job.title.toLowerCase().includes(term))
  const inDepartment = jobs.filter(
    (job) => !job.title.toLowerCase().includes(term) && job.department.toLowerCase().includes(term),
  )
  return [...inTitle, ...inDepartment]
}

interface JobExportRow {
  title: string
  department: string
  status: JobStatus
  managedBy: string
  postedAt: string
  closingDate: string
  totalApplicants: number
  newApplicants: number
}

function toExportRow(job: Job): JobExportRow {
  return {
    title: job.title,
    department: job.department,
    status: job.status,
    managedBy: job.managers.map((manager) => manager.name).join('; '),
    postedAt: job.postedAt,
    closingDate: job.closingDate ?? '',
    totalApplicants: job.totalApplicants,
    newApplicants: job.newApplicants,
  }
}

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Serialises jobs for the Export modal: titles, departments, status, managers, dates, applicant counts. */
function exportJobs(jobs: Job[], format: 'csv' | 'json'): string {
  const rows = jobs.map(toExportRow)
  if (format === 'json') return JSON.stringify(rows, null, 2)
  const header = [
    'Title',
    'Department',
    'Status',
    'Managed by',
    'Date posted',
    'Closing date',
    'Total applicants',
    'New applicants',
  ]
  const lines = rows.map((row) => Object.values(row).map(csvCell).join(','))
  return [header.join(','), ...lines].join('\n')
}

/**
 * A date as yyyy-mm-dd in the user's own timezone. `toISOString` would report
 * the UTC day, which is yesterday for anyone east of Greenwich after midnight.
 */
function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** A valid calendar date that is not in the past, as yyyy-mm-dd; otherwise null. */
function parseFutureDate(day: string, month: string, year: string, today: Date): string | null {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return null
  const d = Number(day)
  const m = Number(month)
  const y = Number(year)
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null
  }
  const startOfToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  if (date.getTime() < startOfToday) return null
  return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export {
  JOB_STATUS_ORDER,
  STATUS_TARGETS,
  allDrafts,
  exportJobs,
  parseFutureDate,
  searchJobs,
  statusChangeMessage,
  statusTargets,
  takesJobs,
  toIsoDate,
}

const COPY_SUFFIX = / - copy(?:\((\d+)\))?$/

/**
 * The title a duplicate gets (the user's call, 29 Dec): "Designer - copy",
 * then "Designer - copy(1)", "Designer - copy(2)"… whichever is free first.
 * Duplicating a copy counts from its original, so it never reads
 * "- copy - copy".
 */
function copyTitle(title: string, taken: Iterable<string>): string {
  const base = title.trim().replace(COPY_SUFFIX, '') || title.trim()
  const used = new Set([...taken].map((name) => name.trim()))
  const first = `${base} - copy`
  if (!used.has(first)) return first
  for (let n = 1; ; n += 1) {
    const next = `${base} - copy(${n})`
    if (!used.has(next)) return next
  }
}

export { copyTitle }
