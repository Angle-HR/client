import { formFromApi, isChoiceType } from '../jobs/application-form'
import { countriesIn, toCountryCode } from '../markets'

import { isoDate, linkUrl } from './application'
import { toE164 } from './phone'

import type {
  ApiApplicationBody,
  ApiPublicCompanyData,
  ApiPublicCompanyJob,
  ApiPublicJob,
  ApiPublicJobData,
  ApiPublicPay,
  ApiUploadBody,
} from './api-types'
import type { ApplicationAnswers } from './application'
import type {
  CareersEmploymentType,
  CareersJobPage,
  CareersPage,
  CareersRole,
  CareersWorkplace,
} from './types'
import type { FormQuestion } from '../jobs/application-form'

const EMPLOYMENT_FROM_API: Record<string, CareersEmploymentType> = {
  full_time: 'Full time',
  part_time: 'Part time',
  contract: 'Contract',
  internship: 'Internship',
}

const WORKPLACE_FROM_API: Record<string, CareersWorkplace> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
}

/** Job states a candidate can be told about. Anything but `open` takes no applications. */
type PublicJobState = 'open' | 'closed' | 'paused' | 'archived'

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** The description as HTML: the sections in the order the API sends them, else the plain text. */
function descriptionHtml(job: ApiPublicJob): string {
  const sections = Object.values(job.description_sections ?? {})
    .map((section) => (typeof section === 'string' ? section : (section.html ?? '')))
    .filter((html) => html.trim() !== '')
  if (sections.length > 0) return sections.map((html) => `<section>${html}</section>`).join('')
  const text = job.description_text?.trim()
  return text ? `<section><p>${escapeHtml(text)}</p></section>` : ''
}

/** Where the job is done: the free text, else the first market's city. */
function locationOf(job: ApiPublicJob): string | undefined {
  if (job.location_text) return job.location_text
  const first = job.locations?.[0]
  return first?.city || first?.market_code || undefined
}

const PAY_PERIOD: Readonly<Record<string, string>> = {
  hour: 'per hour',
  hourly: 'per hour',
  day: 'per day',
  daily: 'per day',
  week: 'per week',
  weekly: 'per week',
  month: 'per month',
  monthly: 'per month',
  year: 'per year',
  yearly: 'per year',
  annual: 'per year',
}

/** The pay as one line. The API sends minor units (pence, cents), so amounts are divided by 100. */
function payText(pay: ApiPublicPay | undefined): string | undefined {
  if (!pay || !pay.currency || (pay.min == null && pay.max == null)) return undefined
  const fmt = (minor: number): string =>
    (minor / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })
  const lo = pay.min && pay.min > 0 ? pay.min : undefined
  const hi = pay.max && pay.max > 0 ? pay.max : undefined
  const range =
    lo !== undefined && hi !== undefined && lo !== hi
      ? `${fmt(lo)} - ${fmt(hi)}`
      : fmt((hi ?? lo) as number)
  if (lo === undefined && hi === undefined) return undefined
  const period = PAY_PERIOD[(pay.period ?? '').toLowerCase()]
  return `${pay.currency} ${range}${period ? ` ${period}` : ''}`
}

/**
 * The public job in the shape the careers screens draw. `jobId` is the job's
 * `public_id`, which is what the careers URL carries. Null when the API sent
 * no job.
 */
function toCareersJobPage(data: ApiPublicJobData, jobId: string): CareersJobPage | null {
  const job = data.job
  if (!job) return null
  const { state, accepting, consent_required: consentRequired } = data
  // Never guessed: without them a closed job would take applications, or a needed consent would
  // not be asked for. The page says that the job couldn't be loaded.
  if (!state || typeof accepting !== 'boolean' || typeof consentRequired !== 'boolean') {
    throw new Error('The job came without its state, accepting or consent_required.')
  }
  return {
    company: { name: job.company ?? '', about: '' },
    job: {
      id: jobId,
      title: job.title ?? '',
      team: job.department ?? '',
      location: locationOf(job),
      workplace: WORKPLACE_FROM_API[job.workplace_type ?? ''] ?? 'On-site',
      employmentType: EMPLOYMENT_FROM_API[job.employment_type ?? ''] ?? 'Full time',
      pay: payText(job.pay),
      seniority: job.seniority || undefined,
      experience: job.experience || undefined,
      skills: job.skills && job.skills.length > 0 ? job.skills : undefined,
      descriptionHtml: descriptionHtml(job),
      questions: formFromApi({ questions: job.questions }).questions,
      placeholders: {},
      markets: data.markets ?? [],
      consentRequired,
      state: state as PublicJobState,
      accepting,
      privacyNoticeUrl: data.privacy_notice_url || undefined,
    },
  }
}

/** A job of the careers page. Null without an id: there would be nothing to open. */
function toCareersRole(job: ApiPublicCompanyJob): CareersRole | null {
  if (!job.public_id) return null
  return {
    id: job.public_id,
    title: job.title ?? '',
    team: job.team ?? '',
    location: job.location || undefined,
    workplace: WORKPLACE_FROM_API[job.workplace_type ?? ''] ?? '',
    employmentType: EMPLOYMENT_FROM_API[job.employment_type ?? ''] ?? '',
  }
}

/** The careers page, from every page of the company's jobs. */
function toCareersPage(company: ApiPublicCompanyData, jobs: ApiPublicCompanyJob[]): CareersPage {
  return {
    company: {
      name: company.name ?? '',
      about: company.about ?? '',
      logo: company.logo_url || undefined,
    },
    roles: jobs.map(toCareersRole).filter((role) => role !== null),
  }
}

/** A question's answer as the API takes it. Files are replaced by upload tokens before this runs. */
function answerToApi(
  question: FormQuestion,
  value: string | string[] | number,
  country?: string,
): unknown {
  if (typeof value === 'number') return value
  // The server wants E.164 ("+447700900123"); people type national numbers, spaces, dashes and brackets.
  if (question.type === 'phone_number' && typeof value === 'string') return toE164(value, country)
  if (question.type === 'number' && typeof value === 'string') return Number(value)
  if (question.type === 'link' && typeof value === 'string') return linkUrl(value)
  if (question.type === 'date' && typeof value === 'string') return isoDate(value) ?? value
  if (!isChoiceType(question.type)) return value
  // The form holds the option labels the candidate saw; the API wants the option ids.
  const idOf = (label: string): string =>
    question.options.find((option) => option.label === label)?.id ?? label
  return Array.isArray(value) ? value.map(idOf) : idOf(value)
}

interface ApplicationBodyInput {
  questions: readonly FormQuestion[]
  answers: ApplicationAnswers
  /** Upload tokens by question key, for the file answers already sent. */
  uploads: Readonly<Record<string, string[]>>
  markets: readonly string[]
  source?: string
  /** The candidate's country, as an ISO code. A job with one market needs none. */
  country?: string
  /** What the candidate ticked. Required, so no form can record an agreement it never asked for. */
  privacyAcknowledged: boolean
  consent: boolean
}

function candidateCountry({ country, markets }: ApplicationBodyInput): string | undefined {
  const [only, ...others] = countriesIn(markets)
  const code = country ?? (others.length === 0 ? only : undefined)
  return code ? toCountryCode(code) : undefined
}

/** The body of an application: answered questions only, keyed by question id. */
function toApplicationBody(input: ApplicationBodyInput): ApiApplicationBody {
  const answers: Record<string, unknown> = {}
  const country = candidateCountry(input)
  for (const question of input.questions) {
    const id = question.id ?? question.key
    const value = input.answers[question.key]
    if (value === undefined) continue
    if (Array.isArray(value) && value.length > 0 && value[0] instanceof File) {
      const tokens = input.uploads[question.key]
      if (tokens?.length) answers[id] = tokens.length === 1 ? tokens[0] : tokens
      continue
    }
    if (value === '' || (Array.isArray(value) && value.length === 0)) continue
    answers[id] = answerToApi(question, value as string | string[] | number, country)
  }
  return {
    answers,
    // The API wants the candidate's country as an ISO code, one of the job's markets. A job with one market has no choice.
    candidate_country: country,
    // Only what the candidate ticked, never assumed.
    privacy_notice_acknowledged: input.privacyAcknowledged,
    consent: input.consent,
    source: input.source,
  }
}

function toUploadBody(question: FormQuestion, file: File): ApiUploadBody {
  return {
    question_id: question.id ?? question.key,
    filename: file.name,
    content_type: file.type || 'application/octet-stream',
    size_bytes: file.size,
  }
}

export {
  descriptionHtml,
  payText,
  toApplicationBody,
  toCareersJobPage,
  toCareersPage,
  toUploadBody,
}
export type { ApplicationBodyInput, PublicJobState }
