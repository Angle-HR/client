'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { DashboardErrorState } from '@/components/dashboard/dashboard-states'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { JobDetailsForm, SectionRule } from '@/components/jobs/create/job-details-form'
import { JobDetailsLoading } from '@/components/jobs/create/job-details-loading'
import { JobFlowHeader } from '@/components/jobs/create/job-flow-header'
import { SaveTemplateModal } from '@/components/jobs/create/save-template-modal'
import { ChooseTemplateModal } from '@/components/jobs/create/start-modals'
import { CENTRED_STEP } from '@/components/jobs/create/step-layout'
import { JobToast } from '@/components/jobs/job-toast'
import { BannerSmall, Button, ListItemToggle, TextButton } from '@/components/ui'
import { leavePage, UnsavedChanges } from '@/components/unsaved-changes'
import { apiMessage } from '@/lib/jobs/api'
import { EMPTY_DRAFT, validateDraft } from '@/lib/jobs/draft'
import {
  draftErrorsFrom,
  draftFromView,
  draftToBody,
  withCompanyAddress,
} from '@/lib/jobs/draft-api'
import { openJobPreview } from '@/lib/jobs/job-preview'
import {
  useDepartments,
  useHiringCatalog,
  useHiringMe,
  useJob,
  useJobTemplates,
  useKyb,
  useMe,
  useSkills,
} from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { isSameData } from '@/lib/same-data'
import { idFromAddress, toShortId } from '@/lib/short-id'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { AiAccess } from '@/lib/jobs/ai-description'
import type { DraftErrors, JobDraft } from '@/lib/jobs/draft'
import type { TemplateDetails } from '@/lib/jobs/templates'

/**
 * The form column: 693px with 40px padding, its blocks Gap/2xl-40 (40px)
 * apart as in Figma. From 1240px wide, where the tips show beside it:
 * - Gap/3xl-44 (44px) apart (not in Figma, which only has the 40px frame).
 * - Centred with its tips (CENTRED_STEP).
 * The width is in rem (693px = 43.3125rem) and the gaps are tokens, so from
 * 1600px wide the page grows with its text (globals.css, "Wide screens").
 */
const FORM_LAYOUT = `flex w-[43.3125rem] max-w-full flex-col gap-40 p-40 min-[1240px]:gap-44 ${CENTRED_STEP}`

/**
 * The "Job details" form, in its three uses. Figma: 8973:613907 for the form,
 * 7964:213397 for editing a job, 8928:542035 for editing a template and
 * 8928:541168 for a job started from a template.
 *
 * - `/dashboard/jobs/new` creates a job.
 * - `?template=<id>` starts it from a template.
 * - `?job=<id>` edits an existing job.
 * - `?template=<id>&mode=edit` edits the template itself.
 *
 * Everything is saved through the hiring API. The later steps (Application
 * form, Permissions, Publish) are not designed yet, so once the details are
 * saved the list is shown again.
 */
function NewJobPage() {
  const router = useRouter()
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const me = useMe()

  const jobId = idFromAddress(params.get('job'))
  const templateId = idFromAddress(params.get('template'))
  const mode = jobId
    ? 'edit-job'
    : templateId && params.get('mode') === 'edit'
      ? 'edit-template'
      : 'create'

  const jobQuery = useJob(jobId)
  const job = jobQuery.data
  // A new job, or a draft opened to edit, saves and goes on to the next step
  // ("Save & continue"). A job past draft only saves its changes.
  const continuesFlow = mode === 'create' || (mode === 'edit-job' && job?.status === 'draft')
  const templatesQuery = useJobTemplates()
  const templates = templatesQuery.data
  const template = templateId ? templates?.find((item) => item.id === templateId) : undefined
  const departmentsQuery = useDepartments()
  const catalogQuery = useHiringCatalog()
  const skillsQuery = useSkills()
  const hiringMeQuery = useHiringMe()
  // The lists that turn the form's names into the API's ids, and back.
  const departments = departmentsQuery.data
  const catalog = catalogQuery.data
  const skills = skillsQuery.data
  // Undefined until it loads; empty when the company has none saved.
  const companyAddress = hiringMeQuery.data
    ? (hiringMeQuery.data.company_address?.trim() ?? '')
    : undefined
  const companyCountry = useKyb().data?.country_code
  // A draft or template fills the form only once it, and the lists that turn
  // its ids into names (departments, the catalogue), have loaded. Until then
  // the form is not shown: typing into the empty form would hide the saved
  // values, and saving it would blank them. A new, blank job waits for none.
  // `isFetched` stays true once a request has settled, even if it failed and
  // is tried again, so a list that fails can't swap the form in and out.
  // (Skills aren't waited for: a saved skill carries its own name.)
  const fillsFromSaved = Boolean(jobId || templateId)
  const loadingSaved =
    Boolean(jobId && !jobQuery.isFetched) ||
    Boolean(templateId && !templatesQuery.isFetched) ||
    (fillsFromSaved && (!departmentsQuery.isFetched || !catalogQuery.isFetched))
  const jobFailed = Boolean(jobId && jobQuery.isError)
  const lookups = useMemo(
    () => ({ departments, catalog, skills, companyAddress, companyCountry }),
    [departments, catalog, skills, companyAddress, companyCountry],
  )

  const startingDraft = useMemo<JobDraft>(() => {
    if (job) return withCompanyAddress(draftFromView(job, lookups), companyAddress)
    if (template) {
      const details = draftFromView(template.details ?? {}, lookups)
      return { ...withCompanyAddress(details, companyAddress), title: template.title }
    }
    return EMPTY_DRAFT
  }, [job, template, lookups, companyAddress])
  // Null until the user edits, so data that loads late still fills the form.
  const [edited, setEdited] = useState<JobDraft | null>(null)
  const draft = useMemo(
    () => (edited ? withCompanyAddress(edited, companyAddress) : startingDraft),
    [edited, startingDraft, companyAddress],
  )
  // The details as last saved here, once they have been.
  const [savedDraft, setSavedDraft] = useState<JobDraft | null>(null)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [choosingTemplate, setChoosingTemplate] = useState(false)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [toast, setToast] = useState<JobToastState | null>(null)
  const [saving, setSaving] = useState(false)
  // A new job, once its first save has created it: later saves update it.
  const [created, setCreated] = useState<{ id: string; revision?: number } | null>(null)
  // "Save as template" details, kept until there is a job to make the template from.
  const [pendingTemplate, setPendingTemplate] = useState<TemplateDetails | null>(null)
  // There is no AI service yet, so access starts as "may connect one". `?ai=`
  // reaches the other states: unavailable, restricted, connected, and the
  // three ways connecting can fail (fails, bad-key, down).
  const aiParam = params.get('ai')
  const [aiAccess, setAiAccess] = useState<AiAccess>(
    aiParam === 'unavailable' || aiParam === 'restricted' || aiParam === 'connected'
      ? aiParam
      : 'disconnected',
  )

  // Say which template the form was started from, once per template.
  const announcedTemplate = useRef<string | null>(null)
  useEffect(() => {
    if (mode !== 'create' || !template || announcedTemplate.current === template.id) return
    announcedTemplate.current = template.id
    setToast({ id: Date.now(), kind: 'done', message: `${template.title} template in use` })
  }, [mode, template])

  function change(patch: Partial<JobDraft>) {
    setEdited((current) => ({ ...(current ?? startingDraft), ...patch }))
    // Clear a field's error as soon as the user edits that field.
    setErrors((current) => {
      const next = { ...current }
      if ('title' in patch) delete next.title
      if ('team' in patch) delete next.team
      if ('closingDate' in patch) delete next.closingDate
      if ('payMin' in patch || 'payMax' in patch || 'payType' in patch) delete next.pay
      return next
    })
  }

  function showProblem(error: unknown) {
    const { errors: fieldErrors, other } = draftErrorsFrom(error)
    setErrors(fieldErrors)
    // Once the errors are on the page, bring the first one into view.
    requestAnimationFrame(() =>
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center' }),
    )
    // Problems with a field that shows no error of its own are said in a toast.
    if (other.length > 0 || Object.keys(fieldErrors).length === 0) {
      setToast({ id: Date.now(), kind: 'error', message: other[0] ?? apiMessage(error) })
    }
  }

  async function save(requireComplete: boolean) {
    if (saving || locked || loadingSaved || jobFailed) return
    const found = validateDraft(draft, new Date())
    // A draft only needs a usable title; moving on needs everything valid.
    const blocking: DraftErrors = requireComplete ? found : { title: found.title }
    if (Object.values(blocking).some(Boolean)) {
      setErrors(blocking)
      document
        .querySelector('[aria-invalid="true"], [role="alert"]')
        ?.scrollIntoView({ block: 'center' })
      return
    }

    setSaving(true)
    // Drawn at once, so the move that follows asks only about edits made during the save. What the
    // server sends back next isn't an edit: keep what's shown.
    const saved = () =>
      flushSync(() => {
        setSavedDraft(draft)
        setEdited((current) => current ?? draft)
      })
    try {
      // The API keeps a template's name and pin, not its job details.
      if (mode === 'edit-template' && template) {
        await requests.updateTemplate(template.id, { name: draft.title.trim() })
        saved()
        await queryClient.invalidateQueries({ queryKey: queryKeys.jobTemplates })
        leavePage(() => router.push('/dashboard/jobs?tab=templates&saved=changes'))
        return
      }

      const body = draftToBody(draft, lookups, new Date())

      if (mode === 'edit-job' && jobId) {
        const answer = await requests.updateJob(jobId, body, job?.revision)
        saved()
        // A draft carries on through the steps, as a new job does: its
        // details are marked finished and the application form opens next.
        if (continuesFlow && requireComplete) {
          await requests.completeJobDetails(jobId, body, answer.revision)
        }
        await queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
        // The next open of this job must carry the new revision.
        await queryClient.invalidateQueries({ queryKey: queryKeys.job(jobId) })
        leavePage(() =>
          router.push(
            continuesFlow && requireComplete
              ? `/dashboard/jobs/new/application?job=${toShortId(jobId)}`
              : '/dashboard/jobs?saved=changes',
          ),
        )
        return
      }

      let current = created
      if (current) {
        const answer = await requests.updateJob(current.id, body, current.revision)
        current = { id: current.id, revision: answer.revision }
      } else {
        // Starting from a template counts as a use of it.
        const answer = await requests.createJob(
          mode === 'create' && template ? { ...body, template_id: template.id } : body,
        )
        current = { id: answer.id ?? '', revision: answer.revision }
      }
      setCreated(current)
      saved()
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobs })

      if (requireComplete) {
        const answer = await requests.completeJobDetails(current.id, body, current.revision)
        setCreated({ id: current.id, revision: answer.revision })
      }
      if (pendingTemplate) {
        await requests.saveJobAsTemplate(current.id, pendingTemplate.name.trim())
        setPendingTemplate(null)
        await queryClient.invalidateQueries({ queryKey: queryKeys.jobTemplates })
      }
      // Finished details carry on to the application form for this job.
      const { id } = current
      leavePage(() =>
        router.push(
          requireComplete
            ? `/dashboard/jobs/new/application?job=${toShortId(id)}`
            : '/dashboard/jobs?saved=draft',
        ),
      )
    } catch (error) {
      showProblem(error)
    } finally {
      setSaving(false)
    }
  }

  // A template is made from a saved job, so its details wait for the job's
  // first save unless the job is already there.
  async function saveTemplate(details: TemplateDetails) {
    setSavingTemplate(false)
    if (!created) {
      setPendingTemplate(details)
      return
    }
    try {
      await requests.saveJobAsTemplate(created.id, details.name.trim())
      await queryClient.invalidateQueries({ queryKey: queryKeys.jobTemplates })
      setToast({ id: Date.now(), kind: 'done', message: 'Template saved' })
    } catch (error) {
      change({ saveAsTemplate: false })
      setToast({ id: Date.now(), kind: 'error', message: apiMessage(error) })
    }
  }

  // The API only lets a draft's details change; anything past draft answers 409.
  const locked = mode !== 'edit-template' && Boolean(job && job.status !== 'draft')
  const unsaved = !locked && !isSameData(draft, savedDraft ?? startingDraft)

  const backHref = mode === 'edit-template' ? '/dashboard/jobs?tab=templates' : '/dashboard/jobs'

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <JobFlowHeader
        current="Job details"
        mode={mode}
        jobId={jobId}
        onSave={() => void save(false)}
        saveDisabled={locked || loadingSaved || jobFailed}
        // The preview shows the details as typed, saved or not.
        onPreview={() => openJobPreview(jobId ?? created?.id ?? null, { draft })}
      />

      {/* `relative` makes this scroll area the box absolutely placed things
          inside it are measured from, so nothing in the step can poke out
          below it and make the dashboard card scroll as well. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void save(true)
          }}
          className={FORM_LAYOUT}
        >
          {locked ? (
            <BannerSmall state="info" outline={false} showCloseButton={false}>
              This job has been published, so its details can no longer be changed here. Only a
              draft can be edited.
            </BannerSmall>
          ) : null}
          <div className="flex h-[24px] items-center justify-between">
            <TextButton
              size="md"
              iconLeft={<DashboardIcon name="chevron-left-solid" size={11} />}
              onClick={() => leavePage(() => router.push(backHref))}
            >
              Back
            </TextButton>
            {mode === 'create' ? (
              <Button
                type="button"
                variant="tertiary"
                accent="default"
                size="sm"
                iconPrefix={<DashboardIcon name="rectangle-group-solid" size={14} />}
                onClick={() => setChoosingTemplate(true)}
              >
                {template ? 'Change template' : 'Use templates'}
              </Button>
            ) : null}
            {mode === 'edit-job' ? (
              // Writing with AI is still being designed.
              <Button
                type="button"
                variant="tertiary"
                accent="default"
                size="sm"
                disabled
                iconPrefix={<DashboardIcon name="sparkles-solid" size={14} />}
              >
                Write with AI
              </Button>
            ) : null}
          </div>

          <div className="flex w-[488px] max-w-full flex-col gap-[16px]">
            <h1 className="-my-[9px] text-subtitle-l leading-[33.1px] font-semibold text-text-primary">
              About the role
            </h1>
            <p className="-my-[5px] text-body-xs leading-19_2 font-medium text-text-secondary">
              Give applicants everything they need to decide if this is the right fit.
            </p>
          </div>

          <SectionRule />

          {loadingSaved ? (
            <JobDetailsLoading />
          ) : jobFailed ? (
            <DashboardErrorState kind="unknown" onRetry={() => void jobQuery.refetch()} />
          ) : (
            <>
              <JobDetailsForm
                draft={draft}
                errors={errors}
                onChange={change}
                ai={{
                  access: aiAccess,
                  onAccessChange: setAiAccess,
                  workspace: me.data?.legal_full_name || me.data?.first_name || 'workspace',
                  connectError:
                    aiParam === 'fails'
                      ? 'general'
                      : aiParam === 'bad-key'
                        ? 'key'
                        : aiParam === 'down'
                          ? 'server'
                          : undefined,
                }}
                onToast={(next) => setToast({ ...next, id: Date.now() })}
              />

              {/* One block in the design: the toggle, then the actions 10px below. */}
              <div className="flex flex-col items-start gap-[10px] pt-[10px] pb-[32px]">
                {mode === 'create' ? (
                  // The row hugs its text (138px in Figma) rather than fixing 138px,
                  // so "Save as template" stays whole when the browser's font
                  // renders a pixel or two wider than Figma's.
                  <div className="w-fit">
                    <ListItemToggle
                      mainText="Save as template"
                      // Flush with the form edge: Figma's unpadded row.
                      padded={false}
                      checked={draft.saveAsTemplate}
                      // Switching it on asks for the template's details; they are
                      // saved from that dialog, and cancelling switches it back off.
                      onChange={(saveAsTemplate) => {
                        change({ saveAsTemplate })
                        if (saveAsTemplate) setSavingTemplate(true)
                        else setPendingTemplate(null)
                      }}
                    />
                  </div>
                ) : null}
                <div className="flex gap-[12px]">
                  <Button
                    type="button"
                    variant="secondary"
                    accent="blue"
                    size="md"
                    iconPrefix={<DashboardIcon name="arrow-left-solid" size={14} />}
                    onClick={() => leavePage(() => router.push(backHref))}
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    accent="blue"
                    size="md"
                    disabled={locked}
                    iconSuffix={<DashboardIcon name="check-circle-solid" size={14} />}
                  >
                    {continuesFlow ? 'Save & continue' : 'Save Changes'}
                  </Button>
                </div>
              </div>
            </>
          )}
        </form>
      </div>

      {choosingTemplate ? (
        <ChooseTemplateModal
          templates={templates ?? []}
          currentId={template?.id}
          onBack={() => setChoosingTemplate(false)}
          onOpenTemplates={() => leavePage(() => router.push('/dashboard/jobs?tab=templates'))}
          onClose={() => setChoosingTemplate(false)}
          onContinue={(id) => {
            setChoosingTemplate(false)
            // The new template replaces whatever was typed, as swapping implies.
            setEdited(null)
            setSavedDraft(null)
            router.replace(`/dashboard/jobs/new?template=${toShortId(id)}`)
          }}
        />
      ) : null}

      {savingTemplate ? (
        <SaveTemplateModal
          defaultName={draft.title.trim() ? `${draft.title.trim()} Template` : ''}
          existingNames={(templates ?? []).map((item) => item.title)}
          onSave={(details) => void saveTemplate(details)}
          onClose={() => {
            setSavingTemplate(false)
            setPendingTemplate(null)
            change({ saveAsTemplate: false })
          }}
        />
      ) : null}
      <JobToast toast={toast} onDismiss={() => setToast(null)} />
      {unsaved ? <UnsavedChanges /> : null}
    </div>
  )
}

/** `useSearchParams` needs a Suspense boundary to keep the route statically renderable. */
function NewJobRoute() {
  return (
    <Suspense fallback={null}>
      <NewJobPage />
    </Suspense>
  )
}

export default NewJobRoute
