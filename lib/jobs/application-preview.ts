import { draftFromView } from './draft-api'

import type { ApiJobView } from './api-types'
import type { JobDraft } from './draft'
import type { DraftLookups } from './draft-api'

/**
 * What the application phone preview shows of the job. Figma: 9270:375985
 * (summary and Application tab) and 9270:378222 (Overview tab).
 */
interface PreviewJob {
  title: string
  companyName: string
  location: string
  workplace: string
  employmentType: string
  team: string
  /** Pay, seniority, experience and skills are empty when not filled in, or hidden from candidates. */
  pay: string
  seniority: string
  experience: string
  skills: string
  /** The role description as HTML, shown on the Overview tab. */
  descriptionHtml: string
}

/**
 * The preview's job, read from the API job view with the same mapping the job
 * details form uses, so labels match what the hiring team entered.
 */
function previewJobFrom(
  view: ApiJobView,
  companyName: string,
  /** The lists that turn the job's ids into names, such as its seniority. */
  lookups: DraftLookups = {},
): PreviewJob {
  const draft = draftFromView(view, lookups)
  return {
    title: draft.title,
    companyName,
    // Left out when the job hides it, as on the careers page.
    location: draft.showLocationOnCareerPage
      ? locationLabel(draft.hiringArea, draft.areas, draft.timezone)
      : '',
    workplace: draft.workplace,
    employmentType: draft.employmentType,
    team: draft.team,
    pay: payLine(draft) ?? '',
    seniority: draft.seniority,
    experience: draft.experience,
    skills: draft.skills.join(', '),
    descriptionHtml: draft.description,
  }
}

/** "Anywhere", the job's areas joined, or its timezone, as the hiring area says. */
function locationLabel(
  hiringArea: 'anywhere' | 'area' | 'timezone',
  areas: readonly string[],
  timezone: string,
): string {
  if (hiringArea === 'anywhere') return 'Anywhere'
  if (hiringArea === 'area') return areas.filter(Boolean).join(', ')
  return timezone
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

export { locationLabel, payLine, previewJobFrom }
export type { PreviewJob }
