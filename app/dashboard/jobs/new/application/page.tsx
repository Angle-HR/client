'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'

import { ApplicationFormBuilder } from '@/components/jobs/create/application-form-builder'
import { ApplicationPreview } from '@/components/jobs/create/application-preview'
import { JobFlowHeader } from '@/components/jobs/create/job-flow-header'
import { CENTRED_STEP } from '@/components/jobs/create/step-layout'
import { JobToast } from '@/components/jobs/job-toast'
import { BannerSmall, TextButton } from '@/components/ui'
import { leavePage } from '@/components/unsaved-changes'
import { getFieldErrors } from '@/lib/api-error'
import { apiMessage } from '@/lib/jobs/api'
import {
  declarationIssues,
  declarationIssuesFromServer,
  defaultApplicationForm,
  formFromApi,
  formToApi,
} from '@/lib/jobs/application-form'
import { previewJobFrom } from '@/lib/jobs/application-preview'
import { openJobPreview } from '@/lib/jobs/job-preview'
import { useApplicationForm, useHiringCatalog, useHiringMe, useJob, useSkills } from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { isSameData } from '@/lib/same-data'
import { idFromAddress, toShortId } from '@/lib/short-id'
import { useCompanyAddress } from '@/lib/use-company-address'

import type { PreviewTab } from '@/components/jobs/create/application-preview'
import type { JobToastState } from '@/components/jobs/job-toast'
import type {
  ApplicationForm,
  DeclarationIssues,
  SpecialCategoryKey,
} from '@/lib/jobs/application-form'
import type { Dispatch, SetStateAction } from 'react'

/**
 * The "Application form" step of job creation. Figma: "Job Creation/Application
 * form" section 9270:393564.
 *
 * `?job=<id>` is the job being set up; Back returns to its job details. The
 * form is loaded for that job and saved back whole. The form lives here so the
 * right-hand phone preview shows the questions as they are edited.
 */
function ApplicationFormPage() {
  const router = useRouter()
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const jobId = idFromAddress(params.get('job'))
  const backHref = jobId ? `/dashboard/jobs/new?job=${toShortId(jobId)}` : '/dashboard/jobs/new'
  const permissionsHref = jobId
    ? `/dashboard/jobs/new/permissions?job=${toShortId(jobId)}`
    : '/dashboard/jobs/new/permissions'

  const formQuery = useApplicationForm(jobId)
  const savedForm = formQuery.data
  // Without a job there is no saved form to load, so the drawn rows stand in.
  const startingForm = useMemo<ApplicationForm | null>(() => {
    if (!jobId) return defaultApplicationForm()
    return savedForm ? formFromApi(savedForm) : null
  }, [jobId, savedForm])
  // Null until the user edits, so a form that loads late still fills the page.
  const [edited, setEdited] = useState<ApplicationForm | null>(null)
  const form = edited ?? startingForm
  // The form as last saved here, once it has been.
  const [lastSaved, setLastSaved] = useState<ApplicationForm | null>(null)
  const [previewTab, setPreviewTab] = useState<PreviewTab>('application')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<JobToastState | null>(null)
  // Shown under the special category fields: from the check before saving, or the server's.
  const [declarationErrors, setDeclarationErrors] = useState<
    Partial<Record<SpecialCategoryKey, DeclarationIssues>>
  >({})

  const job = useJob(jobId).data
  const hiringMe = useHiringMe().data
  const companyAddress = useCompanyAddress()
  const catalog = useHiringCatalog().data
  const skills = useSkills().data
  // Null until the job and its form load: the preview shows its loading card.
  const previewJob = useMemo(
    () =>
      job && form
        ? previewJobFrom(job, hiringMe?.company_name ?? '', {
            catalog,
            skills,
            companyAddress,
          })
        : null,
    [job, hiringMe, companyAddress, catalog, skills, form],
  )

  // The builder updates the form the way useState does, from the latest edit.
  const setForm: Dispatch<SetStateAction<ApplicationForm>> = (update) => {
    setEdited((current) => {
      const base = current ?? startingForm
      if (!base) return current
      return typeof update === 'function' ? update(base) : update
    })
  }

  async function save() {
    if (saving || !jobId || !form) return
    const issues = declarationIssues(form)
    setDeclarationErrors(issues)
    if (Object.keys(issues).length > 0) {
      setToast({
        id: Date.now(),
        kind: 'error',
        message: 'Complete the legal condition and purpose for each special category you ticked',
      })
      return
    }
    setSaving(true)
    try {
      await requests.saveApplicationForm(jobId, formToApi(form), job?.revision)
      // Drawn at once, so the move below asks only about edits made during the save, or a question
      // still open in its editor. What the server sends back next isn't an edit: keep what's shown.
      flushSync(() => {
        setLastSaved(form)
        setEdited((current) => current ?? form)
      })
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
      await queryClient.invalidateQueries({ queryKey: queryKeys.applicationForm(jobId) })
      // The save moved the job's revision on; later steps send it back as If-Match.
      await queryClient.invalidateQueries({ queryKey: queryKeys.job(jobId) })
      leavePage(() => router.push(permissionsHref))
    } catch (error) {
      const placed = declarationIssuesFromServer(form, getFieldErrors(error))
      setDeclarationErrors(placed.issues)
      const placedAny = Object.keys(placed.issues).length > 0
      setToast({
        id: Date.now(),
        kind: 'error',
        message: placedAny
          ? 'Complete the legal condition and purpose for each special category you ticked'
          : apiMessage(error),
      })
    } finally {
      setSaving(false)
    }
  }

  // The API only lets a draft's form change; a job that has been published keeps the one it was published with.
  const locked = Boolean(job && job.status !== 'draft')
  const saveDisabled = saving || !jobId || !form || locked

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Save as draft and Save & continue both save the form. Preview shows the questions as edited. */}
      <JobFlowHeader
        current="Application form"
        mode="create"
        jobId={jobId}
        onSave={() => void save()}
        saveDisabled={saveDisabled}
        onPreview={() => openJobPreview(jobId, form ? { form } : {})}
      />

      {/* `relative` makes this scroll area the box absolutely placed things
          inside it are measured from, so nothing in the step can poke out
          below it and make the dashboard card scroll as well.
          overscroll-none: the end-of-scroll bounce would drag the pinned
          phone along. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-none">
        <div className={`flex min-h-full ${CENTRED_STEP}`}>
          <div className="w-[40rem] max-w-full shrink-0 p-40">
            {locked ? (
              <div className="pb-24">
                <BannerSmall state="info" outline={false} showCloseButton={false}>
                  This job is published, so its application form can&apos;t be changed.
                </BannerSmall>
              </div>
            ) : null}
            {/* Not in Figma: a form that fails to load says so, instead of an empty page. */}
            {!form && formQuery.isError ? (
              <div role="alert" className="flex flex-col items-start gap-[12px]">
                <BannerSmall state="error" outline={false} showCloseButton={false}>
                  We couldn&apos;t load this job&apos;s application form.
                </BannerSmall>
                <TextButton size="md" onClick={() => void formQuery.refetch()}>
                  Try again
                </TextButton>
              </div>
            ) : null}
            {form ? (
              <ApplicationFormBuilder
                backHref={backHref}
                form={form}
                onFormChange={setForm}
                unsaved={!locked && !isSameData(form, lastSaved ?? startingForm)}
                locked={locked}
                onSave={() => void save()}
                saveDisabled={saveDisabled}
                onBack={() => leavePage(() => router.push(backHref))}
                declarationErrors={declarationErrors}
              />
            ) : null}
          </div>
          {/* Figma 9270:375985: the phone preview sits beside the form on wide screens only. */}
          {/* Not in Figma: it stays in place while the form scrolls, 5rem down as Figma
              has it, or nearer the top (24px at least) where the screen is too short
              for that (690px is the phone, the page's header and margins, and 24px
              under the phone). */}
          <aside className="ml-[5.9375rem] hidden w-[283px] shrink-0 pt-(--phone-top) [--phone-top:clamp(24px,100dvh-690px,5rem)] xl:block">
            <div className="sticky top-(--phone-top)">
              <ApplicationPreview
                job={previewJob}
                questions={form?.questions ?? []}
                tab={previewTab}
                onTabChange={setPreviewTab}
              />
            </div>
          </aside>
        </div>
      </div>

      <JobToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

/** `useSearchParams` needs a Suspense boundary to keep the route statically renderable. */
function ApplicationFormRoute() {
  return (
    <Suspense fallback={null}>
      <ApplicationFormPage />
    </Suspense>
  )
}

export default ApplicationFormRoute
