import { toShortId } from '@/lib/short-id'

/** The candidate a link to a job's applicants opens. */
const CANDIDATE_PARAM = 'candidate'

/** Share candidate: the job's applicants with this one open. Who may see them is the server's call. */
function candidateLink(origin: string, jobId: string, appId: string): string {
  const url = new URL(`/dashboard/jobs/${toShortId(jobId)}/applications`, origin)
  url.searchParams.set(CANDIDATE_PARAM, toShortId(appId))
  return url.href
}

function withoutCandidate(href: string): string {
  const url = new URL(href)
  url.searchParams.delete(CANDIDATE_PARAM)
  // Only about how they open, so it goes with them (lib/candidates/links).
  url.searchParams.delete('full')
  return url.href
}

export { CANDIDATE_PARAM, candidateLink, withoutCandidate }
