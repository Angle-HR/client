'use client'

import { useParams, useSearchParams } from 'next/navigation'
import { Suspense, useEffect } from 'react'

import { ApplicationsView } from '@/components/applications/applications-view'
import { CANDIDATE_PARAM, withoutCandidate } from '@/lib/applications/candidate-link'
import { FULL_PARAM, backToCandidates } from '@/lib/candidates/links'
import { backToJobs } from '@/lib/jobs/return-to-jobs'
import { fromShortId, idFromAddress } from '@/lib/short-id'

/** The applicants of one job. */
function JobApplicationsPage() {
  const { id } = useParams<{ id: string }>()
  // Opened from the jobs page (?from=jobs): the top bar links back there.
  const params = useSearchParams()
  const jobsHref = backToJobs(params)
  // Or from the Candidates page (?from=candidates), which opens them in full view.
  const candidatesHref = backToCandidates(params)
  const shared = params.get(CANDIDATE_PARAM)
  // The link is spent once it has opened them, so a reload or Back after
  // closing the panel doesn't open them again.
  useEffect(() => {
    if (shared) window.history.replaceState(null, '', withoutCandidate(window.location.href))
  }, [shared])
  return (
    <ApplicationsView
      jobId={fromShortId(id)}
      backHref={jobsHref ?? candidatesHref}
      backLabel={candidatesHref ? 'Candidates' : undefined}
      openAppId={idFromAddress(shared)}
      openFull={params.get(FULL_PARAM) === '1'}
    />
  )
}

/** `useSearchParams` needs a Suspense boundary to keep the route statically renderable. */
export default function JobApplicationsRoute() {
  return (
    <Suspense fallback={null}>
      <JobApplicationsPage />
    </Suspense>
  )
}
