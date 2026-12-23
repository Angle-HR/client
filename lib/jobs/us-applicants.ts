import { apiStatus } from '../api-error'

import type { Job } from './types'

/**
 * Whether the company has applicants in the United States, which is when
 * deleting jobs shows the EEOC retention notice. Figma's dev note (8928:556215)
 * says "Company with United States applicants", and its example deletes a
 * German and a French job, so it's about the company, not the jobs picked.
 */

type LocatedJob = Pick<Job, 'id' | 'location' | 'totalApplicants'>

interface ApplicantPage {
  items: ReadonlyArray<{ country: string }>
  nextCursor?: string
}

type LoadApplicants = (jobId: string, cursor?: string) => Promise<ApplicantPage>

const US_LOCATIONS = new Set(['us', 'usa', 'united states', 'united states of america'])

/** Whether a job is hiring in the US. A job in several countries lists them: "UK, US". */
function isUsJob(job: Pick<Job, 'location'>): boolean {
  return job.location.split(',').some((place) => US_LOCATIONS.has(place.trim().toLowerCase()))
}

/** How many jobs' applicants are asked for at once. */
const AT_ONCE = 4

async function jobHasUsApplicants(jobId: string, load: LoadApplicants): Promise<boolean> {
  let cursor: string | undefined
  try {
    do {
      const page = await load(jobId, cursor)
      if (page.items.some((applicant) => applicant.country.toUpperCase() === 'US')) return true
      cursor = page.nextCursor
    } while (cursor)
  } catch (error) {
    // A job this person can't open, or one deleted meanwhile, says nothing either way.
    const status = apiStatus(error)
    if (status !== 403 && status !== 404) throw error
  }
  return false
}

/**
 * Looks through the company's applicants and stops at the first one in the US.
 * The API can't be asked for a country, so it reads each job's list, in the
 * order given. A US job with applicants answers it without asking.
 */
async function hasUsApplicants(
  jobs: ReadonlyArray<LocatedJob>,
  load: LoadApplicants,
): Promise<boolean> {
  const withApplicants = jobs.filter((job) => job.totalApplicants > 0)
  if (withApplicants.some(isUsJob)) return true
  for (let start = 0; start < withApplicants.length; start += AT_ONCE) {
    const found = await Promise.all(
      withApplicants.slice(start, start + AT_ONCE).map((job) => jobHasUsApplicants(job.id, load)),
    )
    if (found.includes(true)) return true
  }
  return false
}

export { hasUsApplicants, isUsJob }
export type { LoadApplicants, LocatedJob }
