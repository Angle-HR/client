import { CANDIDATE_PARAM } from '@/lib/applications/candidate-link'
import { idFromAddress, toShortId } from '@/lib/short-id'

import { CANDIDATES_PATH, readView, viewQuery, type CandidateListView } from './view'

import type { PersonApplication } from './api'

/** Which application, and the job it's for. */
type ApplicationRef = Pick<PersonApplication, 'jobId' | 'applicationId'>

/** The profile open over the Candidates page. */
interface OpenedProfile extends ApplicationRef {
  /** The row they're on, when another of that person's applications is open. */
  at: string | null
}

/** The open profile's job: `job` is the list's filter. */
const JOB_PARAM = 'for'
const AT_PARAM = 'at'

/** The Candidates page on a view, with someone's profile open over it or not. */
function candidatesHref(
  view: CandidateListView,
  open?: (ApplicationRef & { at?: string | null }) | null,
): string {
  const params = new URLSearchParams(viewQuery(view))
  if (open) {
    params.set(CANDIDATE_PARAM, toShortId(open.applicationId))
    params.set(JOB_PARAM, toShortId(open.jobId))
    if (open.at) params.set(AT_PARAM, toShortId(open.at))
  }
  const query = params.toString()
  return query ? `${CANDIDATES_PATH}?${query}` : CANDIDATES_PATH
}

/** The profile an address of the Candidates page asks for. */
function readOpened(query: string): OpenedProfile | null {
  const params = new URLSearchParams(query)
  const applicationId = idFromAddress(params.get(CANDIDATE_PARAM))
  const jobId = idFromAddress(params.get(JOB_PARAM))
  if (!applicationId || !jobId) return null
  return { applicationId, jobId, at: idFromAddress(params.get(AT_PARAM)) }
}

/** What a page opened from a profile on the Candidates page carries, to close back to it. */
const fromCandidates = (pageQuery: string): Record<string, string> => ({
  from: 'candidates',
  list: pageQuery.replace(/^\?/, ''),
})

/**
 * The Candidates page to go back to, as it was, or null when the page wasn't
 * opened from there. The query is read and written again, so a link can't
 * point anywhere else.
 */
function backToCandidates(pageQuery: string): string | null {
  const params = new URLSearchParams(pageQuery)
  if (params.get('from') !== 'candidates') return null
  const list = params.get('list') ?? ''
  return candidatesHref(readView(list), readOpened(list))
}

/** Whether the browser's Back leads to this address. False where the browser can't say. */
function isOneBack(href: string): boolean {
  const history = (
    window as {
      navigation?: {
        currentEntry: { index: number } | null
        entries: () => { url: string | null }[]
      }
    }
  ).navigation
  const url = history?.entries()[(history.currentEntry?.index ?? 0) - 1]?.url
  return Boolean(url) && url === new URL(href, window.location.origin).href
}

/** Whether an address is a contract's page, which closes back to the profile. */
const isContractPath = (pathname: string): boolean =>
  /^\/dashboard\/jobs\/[^/]+\/applications\/[^/]+\/contract$/.test(pathname)

export { backToCandidates, candidatesHref, fromCandidates, isContractPath, isOneBack, readOpened }
export type { ApplicationRef, OpenedProfile }
