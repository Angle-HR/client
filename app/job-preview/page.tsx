'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense, useMemo, useSyncExternalStore } from 'react'

import { JobPageView } from '@/components/careers/public-job-page'
import { defaultApplicationForm, formFromApi } from '@/lib/jobs/application-form'
import { EMPTY_DRAFT } from '@/lib/jobs/draft'
import { draftFromView } from '@/lib/jobs/draft-api'
import { parsePreviewStash, previewPageFrom, readPreviewStashText } from '@/lib/jobs/job-preview'
import {
  useApplicationForm,
  useDepartments,
  useHiringCatalog,
  useHiringMe,
  useJob,
  useSkills,
} from '@/lib/queries'
import { idFromAddress } from '@/lib/short-id'
import { useCompanyAddress } from '@/lib/use-company-address'

/** localStorage changes made in another tab arrive as `storage` events. */
function subscribeToStorage(onChange: () => void) {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

/**
 * The job creation flow's Preview: the job's careers page as candidates will
 * see it. Figma: 11913:426209. Opened in its own tab by the flow's Preview
 * button, outside the dashboard shell like the real careers page.
 *
 * `?job=<id>` is the saved job. Edits not saved yet are handed over by the
 * step that opened it (see job-preview.ts) and win over the saved values.
 */
function JobPreviewPage() {
  const jobId = idFromAddress(useSearchParams().get('job'))
  // The flow's hand-over, kept in sync: another Preview click updates this tab.
  // Null on the server, where there is no localStorage.
  const stashText = useSyncExternalStore(
    subscribeToStorage,
    () => readPreviewStashText(jobId) ?? '',
    () => null,
  )
  const stash = useMemo(
    () => (stashText === null ? null : parsePreviewStash(stashText)),
    [stashText],
  )

  const job = useJob(jobId).data
  const savedForm = useApplicationForm(jobId).data
  const hiringMe = useHiringMe().data
  const companyAddress = useCompanyAddress()
  const departments = useDepartments().data
  const catalog = useHiringCatalog().data
  const skills = useSkills().data

  const page = useMemo(() => {
    if (!stash) return null
    const lookups = { departments, catalog, skills, companyAddress }
    const draft = stash.draft ?? (job ? draftFromView(job, lookups) : EMPTY_DRAFT)
    const form = stash.form ?? (savedForm ? formFromApi(savedForm) : defaultApplicationForm())
    return previewPageFrom(draft, form, { name: hiringMe?.company_name ?? 'Your company' })
  }, [stash, job, savedForm, hiringMe, companyAddress, departments, catalog, skills])

  // A saved job is shown once it has loaded, so the page doesn't flash empty.
  if (!page || (jobId && !job && !stash?.draft)) return null

  return (
    <main className="min-h-dvh bg-bg-secondary">
      <JobPageView slug="" company={page.company} job={page.job} preview />
    </main>
  )
}

export default function JobPreviewRoute() {
  return (
    <Suspense>
      <JobPreviewPage />
    </Suspense>
  )
}
