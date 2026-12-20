'use client'

import { useParams, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

import { ApplicationsView } from '@/components/applications/applications-view'
import { backToJobs } from '@/lib/jobs/return-to-jobs'
import { fromShortId } from '@/lib/short-id'

/** The applicants of one job. */
function JobApplicationsPage() {
  const { id } = useParams<{ id: string }>()
  // Opened from the jobs page (?from=jobs): the top bar links back there.
  const backHref = backToJobs(useSearchParams())
  return <ApplicationsView jobId={fromShortId(id)} backHref={backHref} />
}

/** `useSearchParams` needs a Suspense boundary to keep the route statically renderable. */
export default function JobApplicationsRoute() {
  return (
    <Suspense fallback={null}>
      <JobApplicationsPage />
    </Suspense>
  )
}
