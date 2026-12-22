import { toShortId } from '../short-id'
import { JOB_PREVIEW_PREFIX } from '../storage-keys'

import { locationLabel } from './application-preview'

import type { ApplicationForm } from './application-form'
import type { JobDraft } from './draft'
import type { CareersEmploymentType, CareersJobPage } from '../careers/types'

/**
 * The job creation flow's Preview: the careers job page as candidates will see
 * it, filled from what has been entered so far. Figma: 11913:426209.
 */

const EMPLOYMENT: Record<Exclude<JobDraft['employmentType'], ''>, CareersEmploymentType> = {
  'Full-time': 'Full time',
  'Part-time': 'Part time',
  Contract: 'Contract',
  // The careers page has no freelance type; it is closest to a contract.
  Freelance: 'Contract',
  Internship: 'Internship',
}

const PAY_PERIOD: Record<JobDraft['payPeriod'], string> = {
  hourly: 'per hour',
  monthly: 'per month',
  annually: 'per year',
}

/** The pay as the careers page writes it, or nothing when it is hidden or not set. */
function payLine(draft: JobDraft): string | undefined {
  if (!draft.showPayOnCareerPage || !draft.currency) return undefined
  const amount = (value: string) => {
    const number = Number(value.replace(/,/g, ''))
    return value.trim() && Number.isFinite(number)
      ? number.toLocaleString('en-US', { maximumFractionDigits: 2 })
      : ''
  }
  const min = amount(draft.payMin)
  const max = draft.payType === 'range' ? amount(draft.payMax) : ''
  const range = min && max && min !== max ? `${min} - ${max}` : min || max
  return range ? `${draft.currency} ${range} ${PAY_PERIOD[draft.payPeriod]}` : undefined
}

interface PreviewCompany {
  name: string
  logo?: string
}

/** The careers job page for the flow's draft and application form. */
function previewPageFrom(
  draft: JobDraft,
  form: ApplicationForm,
  company: PreviewCompany,
): CareersJobPage {
  const location = draft.showLocationOnCareerPage
    ? locationLabel(draft.hiringArea, draft.areas, draft.timezone)
    : ''
  return {
    company: { name: company.name, about: '', logo: company.logo },
    job: {
      id: 'preview',
      title: draft.title,
      team: draft.team,
      location: location || undefined,
      // Unchosen fields stay empty so the meta column leaves their rows out.
      workplace: draft.workplace,
      employmentType: draft.employmentType ? EMPLOYMENT[draft.employmentType] : '',
      pay: payLine(draft),
      seniority: draft.seniority || undefined,
      experience: draft.experience || undefined,
      skills: draft.skills.length > 0 ? draft.skills : undefined,
      descriptionHtml: draft.description.trim() ? `<section>${draft.description}</section>` : '',
      questions: form.questions,
      placeholders: {},
      // So the preview shows the consent tick-box candidates will see.
      consentRequired: draft.lawfulBasis === 'consent',
    },
  }
}

/**
 * Unsaved edits handed to the preview tab. Each step adds what it holds (the
 * job details step its draft, the application step its form); the rest comes
 * from the saved job. Kept in localStorage because the preview opens in a new tab.
 */
interface PreviewStash {
  draft?: JobDraft
  form?: ApplicationForm
}

const stashKey = (jobId: string | null) => `${JOB_PREVIEW_PREFIX}${jobId ?? 'new'}`

function writePreviewStash(jobId: string | null, stash: PreviewStash): void {
  try {
    window.localStorage.setItem(stashKey(jobId), JSON.stringify(stash))
  } catch {
    // Storage full or blocked: the preview falls back to the saved job.
  }
}

/** The stash's stored text: the preview subscribes to it, so a new hand-over updates an open tab. */
function readPreviewStashText(jobId: string | null): string | null {
  try {
    return window.localStorage.getItem(stashKey(jobId))
  } catch {
    return null
  }
}

function parsePreviewStash(text: string | null): PreviewStash {
  try {
    return text ? (JSON.parse(text) as PreviewStash) : {}
  } catch {
    return {}
  }
}

/** Where the preview lives, for this job or for one not saved yet. */
function previewHref(jobId: string | null): string {
  return jobId ? `/job-preview?job=${toShortId(jobId)}` : '/job-preview'
}

/**
 * Hands the step's unsaved edits to the preview and opens it in a new tab, so
 * the flow (and anything typed) stays where it is.
 */
function openJobPreview(jobId: string | null, stash: PreviewStash): void {
  writePreviewStash(jobId, stash)
  window.open(previewHref(jobId), '_blank')
}

export {
  openJobPreview,
  parsePreviewStash,
  previewHref,
  previewPageFrom,
  readPreviewStashText,
  writePreviewStash,
}
export type { PreviewCompany, PreviewStash }
