'use client'

import { useRouter } from 'next/navigation'

import { DashboardErrorState, WelcomeEmptyState } from '@/components/dashboard/dashboard-states'
import { useJobs, useKyb, useMe } from '@/lib/queries'

function DashboardPage() {
  const router = useRouter()
  const me = useMe()
  const kyb = useKyb()
  // The same list the Jobs page reads, so going there next is instant.
  const jobs = useJobs()

  if (me.isError) {
    // Offline is its own state in the design; anything else is the generic
    // failure, which is the only one that offers support.
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    return (
      <DashboardErrorState
        kind={offline ? 'connection' : 'unknown'}
        onRetry={() => void me.refetch()}
      />
    )
  }

  // The organization's verification decides it (a company's KYB or an individual's identity review). Until
  // it has loaded, or where none can be read, completing onboarding counts as verified, as in the layout.
  const verification = kyb.data
    ? kyb.data.status === 'verified'
      ? 'verified'
      : 'pending'
    : me.data?.onboarding?.status === 'completed'
      ? 'verified'
      : 'pending'

  return (
    <WelcomeEmptyState
      verification={verification}
      // A failed jobs request falls back to the new-workspace welcome.
      loading={me.isPending || jobs.isPending}
      jobCount={jobs.data?.length}
      onCreateJob={() => router.push('/dashboard/jobs')}
    />
  )
}

export default DashboardPage
