import { toShortId } from '@/lib/short-id'

/**
 * Where a job's applicants page goes back to. Opened from the jobs page, the
 * top bar's first item is "Jobs" and goes back there, on the tab and view
 * (list or grid) it was opened from. Otherwise it stays "Candidates" (the
 * user's call, 20 Dec). Only these known values are read back, so the link
 * can't be pointed anywhere else.
 */

type JobsTab = 'all' | 'drafts' | 'archived' | 'templates'
type JobsView = 'list' | 'board'

/** The jobs tabs a link can carry back (Templates opens no applicants). */
const RETURN_TABS: ReadonlyArray<JobsTab> = ['drafts', 'archived']

/** A job's applicants, opened from the jobs page on `tab` in `view`. */
function applicantsFromJobs(jobId: string, tab: JobsTab, view: JobsView): string {
  const params = new URLSearchParams({ from: 'jobs' })
  if (RETURN_TABS.includes(tab)) params.set('jobsTab', tab)
  if (view === 'board') params.set('jobsView', 'board')
  return `/dashboard/jobs/${toShortId(jobId)}/applications?${params.toString()}`
}

/** The jobs page link an applicants page's params ask for, or null when it wasn't opened from there. */
function backToJobs(params: { get: (key: string) => string | null }): string | null {
  if (params.get('from') !== 'jobs') return null
  const back = new URLSearchParams()
  const tab = params.get('jobsTab') as JobsTab | null
  if (tab && RETURN_TABS.includes(tab)) back.set('tab', tab)
  if (params.get('jobsView') === 'board') back.set('view', 'board')
  const query = back.toString()
  return query ? `/dashboard/jobs?${query}` : '/dashboard/jobs'
}

/** The jobs page's view from its own `?view=`: the grid when asked, else the list. */
function jobsViewFrom(params: { get: (key: string) => string | null }): JobsView {
  return params.get('view') === 'board' ? 'board' : 'list'
}

export { applicantsFromJobs, backToJobs, jobsViewFrom }
export type { JobsTab, JobsView }
