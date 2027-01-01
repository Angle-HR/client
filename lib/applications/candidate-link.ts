import { toShortId } from '@/lib/short-id'

/** The candidate a link to a job's applicants opens. */
const CANDIDATE_PARAM = 'candidate'

/** Share candidate: the job's applicants with this one open. Who may see them is the server's call. */
function candidateLink(origin: string, jobId: string, appId: string): string {
  const url = new URL(`/dashboard/jobs/${toShortId(jobId)}/applications`, origin)
  url.searchParams.set(CANDIDATE_PARAM, toShortId(appId))
  return url.href
}

/** Another job's applicants with this one open. `query` is the page's own, which keeps its way back. */
function applicantsHref(
  { jobId, applicationId }: { jobId: string; applicationId: string },
  query: string,
): string {
  const params = new URLSearchParams(query)
  params.set(CANDIDATE_PARAM, toShortId(applicationId))
  return `/dashboard/jobs/${toShortId(jobId)}/applications?${params.toString()}`
}

function withoutCandidate(href: string): string {
  const url = new URL(href)
  url.searchParams.delete(CANDIDATE_PARAM)
  return url.href
}

export { CANDIDATE_PARAM, applicantsHref, candidateLink, withoutCandidate }
