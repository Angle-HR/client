import { CANDIDATE_PARAM } from '@/lib/applications/candidate-link'
import { toShortId } from '@/lib/short-id'

import { readView, viewHref, viewQuery, type CandidateListView } from './view'

import type { CandidateRow } from './api'

/** Opens the candidate in full view, not as the side panel. Spent with CANDIDATE_PARAM. */
const FULL_PARAM = 'full'

/**
 * Someone's profile from the Candidates page: their panel, filling the window,
 * on the application the row shows. The page has no address of its own, so it
 * is their job's applicants page with them open. It carries the list's query,
 * for the link back.
 */
function profileHref(
  row: Pick<CandidateRow, 'jobId' | 'applicationId'>,
  view: CandidateListView,
): string {
  const params = new URLSearchParams({
    [CANDIDATE_PARAM]: toShortId(row.applicationId),
    [FULL_PARAM]: '1',
    from: 'candidates',
  })
  const list = viewQuery(view)
  if (list) params.set('list', list)
  return `/dashboard/jobs/${toShortId(row.jobId)}/applications?${params.toString()}`
}

/**
 * The Candidates page to go back to, or null when it wasn't opened from there.
 * The query is read and written again, so a link can't point anywhere else.
 */
function backToCandidates(params: { get: (key: string) => string | null }): string | null {
  if (params.get('from') !== 'candidates') return null
  return viewHref(readView(params.get('list') ?? ''))
}

/** Whether an address is a job's applicants page, where a row leads. */
const isProfilePath = (pathname: string): boolean =>
  /^\/dashboard\/jobs\/[^/]+\/applications$/.test(pathname)

export { FULL_PARAM, backToCandidates, isProfilePath, profileHref }
