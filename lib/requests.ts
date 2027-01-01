import { apiClient, sendRequest, timeoutFor } from '@/config/api-client'

import { apiStatus, getApiErrorDetails } from './api-error'
import { applicationListParams, toApplicant, toApplicantDetail } from './applications/api'
import {
  toAttachment,
  toEmailTemplate,
  toInterview,
  toMessage,
  toOffer,
  toOfferEvent,
  toOfferTemplate,
} from './applications/communications'
import { toContactInfo, type ContactInfo } from './applications/contact-info'
import { toAvailability, toBookingLink, toSentLink } from './applications/events'
import { toMailbox } from './applications/mailbox'
import { toPublicOffer } from './applications/offers'
import { toActivity, toNote, toReason, toStage, toTag } from './applications/pipeline'
import { toParsedResume } from './applications/resume'
import { toSignature } from './applications/signatures'
import { toCandidatePage, toPersonApplication } from './candidates/api'
import { candidateListParams } from './candidates/view'
import { toApplicationBody, toCareersJobPage, toCareersPage, toUploadBody } from './careers/api'
import { newRequest, repeatOf } from './careers/attempt'
import { toContract, toContractFile } from './contracts/contract'
import { toContractTemplate } from './contracts/templates'
import { ENDPOINTS } from './endpoints'
import { countsByStatus, jobListParams, toJob, toManager, toTemplate } from './jobs/api'
import { currentRevision, forgetRevisions, recordRevision } from './jobs/revisions'

import type {
  Applicant,
  ApplicantDetail,
  ApplicationStatus,
  CandidateFields,
} from './applications/api'
import type {
  ApiApplicationDetail,
  ApiApplicationPage,
  ApiApplicationResult,
  ApiContactInfo,
  ApiFileLink,
  ApplicationDecision,
  ApplicationListQuery,
} from './applications/api-types'
import type {
  ApiAttachment,
  ApiInterview,
  ApiMessage,
  ApiOffer,
  ApiOfferEvent,
  ApiOfferTemplate,
  ApiEmailTemplate,
  Attachment,
  EmailTemplate,
  EmailTemplateBody,
  Interview,
  InterviewBody,
  Message,
  MessageBody,
  Offer,
  OfferBody,
  OfferEvent,
  OfferTemplate,
} from './applications/communications'
import type {
  ApiAvailability,
  ApiBookingLink,
  ApiSentLink,
  Availability,
  BookingLink,
  BookingLinkBody,
  SentLink,
} from './applications/events'
import type { ApiMailbox, Mailbox, MailboxProvider } from './applications/mailbox'
import type { ApiPublicOffer, PublicOffer } from './applications/offers'
import type {
  ActivityItem,
  ApiActivityPage,
  ApiNote,
  ApiReason,
  ApiStage,
  ApiTag,
  DisqualifyReason,
  Note,
  NoteBody,
  NoteList,
  PipelineStage,
  Tag,
} from './applications/pipeline'
import type { ApiParsedResume, ParsedResume } from './applications/resume'
import type { ApiSignature, Signature, SignatureBody } from './applications/signatures'
import type {
  ApiCandidatePage,
  ApiPersonApplication,
  CandidatePage,
  PersonApplication,
} from './candidates/api'
import type { CandidateListView } from './candidates/view'
import type {
  ApiApplicationReceipt,
  ApiPublicCompanyData,
  ApiPublicCompanyJob,
  ApiPublicJobData,
  ApiUploadTarget,
} from './careers/api-types'
import type { ApplicationAnswers } from './careers/application'
import type { ApplicationAttempt } from './careers/attempt'
import type { CareersJob, CareersJobPage, CareersPage } from './careers/types'
import type {
  ApiGate,
  ApiMarketsBody,
  ApiRulesBody,
  ApiRulesView,
  ApiShareKit,
} from './compliance/api-types'
import type {
  ApiContract,
  ApiContractDocument,
  Contract,
  ContractBody,
  ContractFile,
  ContractRef,
  FieldValues,
} from './contracts/contract'
import type {
  ApiContractTemplate,
  ContractTemplate,
  ContractTemplateBody,
} from './contracts/templates'
import type {
  ApiApplicationForm,
  ApiApplicationFormBody,
  ApiBulkResult,
  ApiCatalog,
  ApiCatalogItem,
  ApiDepartment,
  ApiHiringMe,
  ApiJobCounts,
  ApiJobBody,
  ApiJobView,
  ApiJobListItem,
  ApiJobMember,
  ApiPerson,
  ApiPublishCheck,
  ApiPublishResult,
  ApiTemplate,
  ApiTemplateExport,
  ApiTimezone,
  JobListQuery,
} from './jobs/api-types'
import type { JobTemplate } from './jobs/templates'
import type { Job, JobManager, JobStatus } from './jobs/types'
import type {
  ApiCompanySetup,
  ApiDpiaBody,
  ApiKybRetryBody,
  ApiKybState,
  ApiKybSubmitBody,
  ApiPrivacyContactBody,
} from './organization/api-types'
import type {
  ApiApplicantSettings,
  ApiApplicantSettingsBody,
  ApiHiringSettings,
} from './settings/api-types'
import type {
  ApiResponse,
  AuthAcceptInvitePayload,
  AuthForgotPasswordData,
  AuthForgotPasswordPayload,
  AuthInviteData,
  AuthLoginOtpRequestPayload,
  AuthLoginOtpVerifyPayload,
  AuthLoginPayload,
  AuthLoginResult,
  AuthMeData,
  AuthResendVerificationPayload,
  AuthResetPasswordData,
  AuthResetPasswordPayload,
  AuthSignupData,
  AuthSignupPatchPayload,
  AuthSignupPayload,
  AuthSessionData,
  AuthTotpConfirmPayload,
  AuthTotpDisablePayload,
  AuthTotpEnrollData,
  AuthTotpLoginPayload,
  AuthVerifyEmailPayload,
  BusinessType,
  CompanyRole,
  Country,
  IdentificationRequirementsData,
  OnboardingIndustry,
  OrganizationInviteData,
  OrganizationInvitePayload,
  ProductAddressData,
  ProductAddressPayload,
  ProductAddressSearchData,
  ProductAddressSearchPayload,
  ProductAddressVerifyData,
  ProductAddressVerifyPayload,
  ProductBusinessData,
  ProductBusinessPayload,
  ProductComplianceData,
  ProductCompliancePayload,
  ProductOnboardingCompleteData,
  ProductOnboardingStatusData,
  ProductProfileData,
  ProductProfilePayload,
} from './types'

/** The roles a person can hold on one job's hiring team. */
export type JobMemberRole = 'hiring_manager' | 'recruiter' | 'interviewer' | 'viewer'

// The most the list endpoint returns at once, and a stop so a bad cursor
// cannot loop for ever.
const JOBS_PAGE_SIZE = 100
/** The same for a public careers page. */
const CAREERS_PAGE_SIZE = 50
const MAX_JOB_PAGES = 50

async function allJobRows(query: JobListQuery): Promise<ApiJobListItem[]> {
  const rows: ApiJobListItem[] = []
  let cursor: string | undefined
  for (let page = 0; page < MAX_JOB_PAGES; page += 1) {
    const { data } = await apiClient.get<ApiResponse<ApiJobListItem[]> & CursorMeta>(
      ENDPOINTS.jobs.list(),
      { params: jobListParams({ ...query, limit: JOBS_PAGE_SIZE, cursor }) },
    )
    rows.push(...(data.data ?? []))
    if (!data.meta?.has_more || !data.meta.next_cursor) break
    cursor = data.meta.next_cursor
  }
  return rows
}

/**
 * user id → name, for the ids a job or template carries. The names are only
 * labels: `GET /hiring/people` needs the permission to add people to jobs,
 * which a person who may view jobs (a line manager, say) does not have, and
 * that 403 must not take the jobs list down with it. Without the lookup,
 * creators show as "Unknown".
 */
async function peopleById(): Promise<Map<string, string>> {
  try {
    const { data } = await apiClient.get<ApiResponse<ApiPerson[]>>(ENDPOINTS.hiring.people())
    return new Map((data.data ?? []).map((person) => [person.user_id ?? '', person.name ?? '']))
  } catch {
    return new Map()
  }
}

/** The list endpoints page with a cursor carried in the envelope's meta. */
interface CursorMeta {
  meta?: { has_more?: boolean; next_cursor?: string }
}

/** There is no such thing, or it has ended: an answer, not a failure. */
function isGone(error: unknown): boolean {
  const status = apiStatus(error)
  return status === 404 || status === 410
}

/** What a job write may answer with. The members and the gates carry no revision. */
interface RevisedAnswer {
  revision?: number
  job_revision?: number
  job?: { revision?: number }
}

/**
 * Sends a change to a job with the revision it is based on, so the API can refuse to overwrite a
 * newer one, and keeps the revision it answers with (lib/jobs/revisions.ts). Every job write goes
 * through here. A caller that never loaded the job, such as an undo, has no revision, so the job's
 * current one is read; the write is then not checked against anything older.
 */
async function changeJob<T>(
  jobId: string,
  held: number | undefined,
  send: (config: { headers: Record<string, string> }) => Promise<{ data: ApiResponse<T> }>,
): Promise<T> {
  const sent =
    held === undefined
      ? ((await apiClient.get<ApiResponse<{ revision?: number }>>(ENDPOINTS.jobs.one(jobId))).data
          .data.revision ?? 0)
      : currentRevision(jobId, held)
  try {
    const { data } = await send({ headers: { 'If-Match': String(sent) } })
    const answer = data?.data as RevisedAnswer | null | undefined
    recordRevision(jobId, sent, answer?.revision ?? answer?.job_revision ?? answer?.job?.revision)
    return data?.data
  } catch (error) {
    if (getApiErrorDetails(error)?.current_revision !== undefined) forgetRevisions(jobId)
    throw error
  }
}

/** A note as the API takes it: only its text for now, and all of it where the server keeps the rest. */
function noteFields(note: NoteBody) {
  if (!note.full) return { body: note.body }
  return {
    body: note.body,
    visibility: note.visibility,
    mentions: note.mentions.map((item) => ({ user_id: item.userId, name: item.name })),
    attachment_ids: note.attachmentIds,
  }
}

const requests = {
  getCountries: async (): Promise<Country[]> => {
    const { data } = await apiClient.get<ApiResponse<Country[]>>(ENDPOINTS.countries())
    return data.data
  },

  // ── Product auth ──────────────────────────────────────────────────────────

  signup: async (payload: AuthSignupPayload): Promise<AuthSignupData> => {
    const { data } = await apiClient.post<ApiResponse<AuthSignupData>>(
      ENDPOINTS.auth.signup(),
      payload,
    )
    return data.data
  },

  updateSignupEmail: async (payload: AuthSignupPatchPayload): Promise<AuthSignupData> => {
    const { data } = await apiClient.patch<ApiResponse<AuthSignupData>>(
      ENDPOINTS.auth.signup(),
      payload,
    )
    return data.data
  },

  verifyEmail: async (payload: AuthVerifyEmailPayload): Promise<AuthSessionData> => {
    const { data } = await apiClient.post<ApiResponse<AuthSessionData>>(
      ENDPOINTS.auth.verifyEmail(),
      payload,
    )
    return data.data
  },

  resendVerification: async (payload: AuthResendVerificationPayload): Promise<AuthSignupData> => {
    const { data } = await apiClient.post<ApiResponse<AuthSignupData>>(
      ENDPOINTS.auth.resendVerification(),
      payload,
    )
    return data.data
  },

  login: async (payload: AuthLoginPayload): Promise<AuthLoginResult> => {
    const { data } = await apiClient.post<ApiResponse<AuthLoginResult>>(
      ENDPOINTS.auth.login(),
      payload,
    )
    return data.data
  },

  requestLoginOtp: async (payload: AuthLoginOtpRequestPayload): Promise<AuthSignupData> => {
    const { data } = await apiClient.post<ApiResponse<AuthSignupData>>(
      ENDPOINTS.auth.loginOtpRequest(),
      payload,
    )
    return data.data
  },

  verifyLoginOtp: async (payload: AuthLoginOtpVerifyPayload): Promise<AuthLoginResult> => {
    const { data } = await apiClient.post<ApiResponse<AuthLoginResult>>(
      ENDPOINTS.auth.loginOtpVerify(),
      payload,
    )
    return data.data
  },

  verifyLoginTotp: async (payload: AuthTotpLoginPayload): Promise<AuthSessionData> => {
    const { data } = await apiClient.post<ApiResponse<AuthSessionData>>(
      ENDPOINTS.auth.loginTotp(),
      payload,
    )
    return data.data
  },

  logout: async (): Promise<void> => {
    await apiClient.post(ENDPOINTS.auth.logout())
  },

  forgotPassword: async (payload: AuthForgotPasswordPayload): Promise<AuthForgotPasswordData> => {
    const { data } = await apiClient.post<ApiResponse<AuthForgotPasswordData>>(
      ENDPOINTS.auth.forgotPassword(),
      payload,
    )
    return data.data
  },

  resetPassword: async (payload: AuthResetPasswordPayload): Promise<AuthResetPasswordData> => {
    const { data } = await apiClient.post<ApiResponse<AuthResetPasswordData>>(
      ENDPOINTS.auth.resetPassword(),
      payload,
    )
    return data.data
  },

  /** The company and all its open roles, or null when no company has that slug. */
  getCareersPage: async (companySlug: string): Promise<CareersPage | null> => {
    const jobs: ApiPublicCompanyJob[] = []
    let company: ApiPublicCompanyData = {}
    let cursor: string | undefined
    try {
      for (let page = 0; page < MAX_JOB_PAGES; page += 1) {
        const { data } = await apiClient.get<ApiResponse<ApiPublicCompanyData>>(
          ENDPOINTS.public.company(companySlug),
          { params: { limit: CAREERS_PAGE_SIZE, cursor } },
        )
        company = data.data
        jobs.push(...(company.jobs ?? []))
        cursor = company.next_cursor
        if (!cursor) break
      }
    } catch (error) {
      if (isGone(error)) return null
      throw error
    }
    return toCareersPage(company, jobs)
  },

  /**
   * One public job, by its `public_id` (the careers URL's job segment). Null
   * when there is no such job or it is gone. The slug stays in the URL only;
   * the endpoint needs the id alone.
   */
  getPublicJob: async (_companySlug: string, jobId: string): Promise<CareersJobPage | null> => {
    try {
      const { data } = await apiClient.get<ApiResponse<ApiPublicJobData>>(
        ENDPOINTS.public.job(jobId),
      )
      return toCareersJobPage(data.data, jobId)
    } catch (error) {
      if (isGone(error)) return null
      throw error
    }
  },

  /**
   * Sends a candidate's answers. Each picked file is sent to its own one-time
   * URL first, and its token stands in for the file in the application. Passing
   * the same `attempt` again makes a retry the same request (careers/attempt.ts).
   */
  submitApplication: async (
    job: CareersJob,
    answers: ApplicationAnswers,
    declaration: { country?: string; privacyAcknowledged: boolean; consent: boolean },
    source?: string,
    attempt: ApplicationAttempt = {},
  ): Promise<void> => {
    const rest = { declaration, source }
    let request = repeatOf(attempt, answers, rest)
    if (!request) {
      const uploads: Record<string, string[]> = {}
      for (const question of job.questions) {
        const files = answers[question.key]
        if (!Array.isArray(files) || !files.every((item): item is File => item instanceof File))
          continue
        const tokens: string[] = []
        uploads[question.key] = tokens
        for (const file of files) {
          const { data } = await apiClient.post<ApiResponse<ApiUploadTarget>>(
            ENDPOINTS.public.uploads(job.id),
            toUploadBody(question, file),
          )
          const target = data.data
          // Never send the file anywhere but where the API said.
          if (!target.url) throw new Error('The upload target has no URL')
          // The target is a pre-signed URL: it takes exactly the returned headers and no sign-in.
          await sendRequest({
            url: target.url,
            method: target.method ?? 'PUT',
            headers: target.headers,
            body: file,
            timeout: timeoutFor(file),
          })
          if (target.token) tokens.push(target.token)
        }
      }
      const body = toApplicationBody({
        questions: job.questions,
        answers,
        uploads,
        markets: job.markets ?? [],
        source,
        ...declaration,
      })
      request = newRequest(attempt, answers, rest, body)
    }
    try {
      await apiClient.post<ApiResponse<ApiApplicationReceipt>>(
        ENDPOINTS.public.applications(job.id),
        request.body,
        { headers: { 'Idempotency-Key': request.key } },
      )
    } catch (error) {
      // Refused for what it held, which can be a file ("upload it again"): send the files afresh.
      if (apiStatus(error) === 400) attempt.last = undefined
      throw error
    }
  },

  /** One page of a job's applications, newest first, with the job's counts per status. */
  getApplications: async (
    jobId: string,
    query: ApplicationListQuery = {},
    cursor?: string,
  ): Promise<{
    items: Applicant[]
    counts: Record<string, number>
    stageCounts: Record<string, number>
    nextCursor?: string
  }> => {
    const { data } = await apiClient.get<ApiResponse<ApiApplicationPage>>(
      ENDPOINTS.jobs.applications(jobId),
      { params: applicationListParams(query, cursor) },
    )
    return {
      items: (data.data.items ?? []).map(toApplicant),
      counts: data.data.counts ?? {},
      stageCounts: data.data.stage_counts ?? {},
      nextCursor: data.data.next_cursor || undefined,
    }
  },

  /** Everyone who has applied, a page at a time. The counts and filter options come with the first. */
  getCandidates: async (
    view: CandidateListView,
    cursor?: string,
    starred?: ReadonlyArray<string>,
  ): Promise<CandidatePage> => {
    const { data } = await apiClient.get<ApiResponse<ApiCandidatePage>>(
      ENDPOINTS.hiring.candidates(),
      { params: candidateListParams(view, new Date(), cursor, starred) },
    )
    return toCandidatePage(data.data)
  },

  /** One application with its answers. Reading it records that this person opened it. */
  getApplication: async (jobId: string, appId: string): Promise<ApplicantDetail> => {
    const { data } = await apiClient.get<ApiResponse<ApiApplicationDetail>>(
      ENDPOINTS.jobs.application(jobId, appId),
    )
    return toApplicantDetail(data.data)
  },

  /** The same person's applications to other jobs the signed-in person can see. */
  getOtherApplications: async (jobId: string, appId: string): Promise<PersonApplication[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiPersonApplication[] | null>>(
      ENDPOINTS.jobs.otherApplications(jobId, appId),
    )
    return (data.data ?? []).map(toPersonApplication)
  },

  /** A link to one of an application's files. It works for five minutes. */
  getApplicationFileLink: async (
    jobId: string,
    appId: string,
    fileId: string,
  ): Promise<ApiFileLink> => {
    const { data } = await apiClient.get<ApiResponse<ApiFileLink>>(
      ENDPOINTS.jobs.applicationFile(jobId, appId, fileId),
    )
    return data.data
  },

  /** Decides a flagged application. The person deciding must have been the last to open it. */
  reviewApplication: async (
    jobId: string,
    appId: string,
    body: {
      decision: ApplicationDecision
      reason?: string
      note?: string
      message?: MessageBody
    },
  ): Promise<ApiApplicationResult> => {
    const { data } = await apiClient.post<ApiResponse<ApiApplicationResult>>(
      ENDPOINTS.jobs.applicationReview(jobId, appId),
      body,
    )
    return data.data
  },

  /** Moves an application along: see `STATUS_TARGETS` for what each status allows. */
  changeApplicationStatus: async (
    jobId: string,
    appId: string,
    body: { status: ApplicationStatus; note?: string },
  ): Promise<ApiApplicationResult> => {
    const { data } = await apiClient.post<ApiResponse<ApiApplicationResult>>(
      ENDPOINTS.jobs.applicationStatus(jobId, appId),
      body,
    )
    return data.data
  },

  /** The emails written to an application's candidate, newest first. */
  getApplicationEmails: async (jobId: string, appId: string): Promise<Message[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiMessage[]>>(
      ENDPOINTS.jobs.applicationEmails(jobId, appId),
    )
    return (data.data ?? []).map(toMessage)
  },

  /** Writes to the candidate now or later. The recipient is the application's candidate. */
  sendApplicationEmail: async (
    jobId: string,
    appId: string,
    body: MessageBody,
  ): Promise<Message> => {
    const { data } = await apiClient.post<ApiResponse<ApiMessage>>(
      ENDPOINTS.jobs.applicationEmails(jobId, appId),
      body,
    )
    return toMessage(data.data)
  },

  /** The message as the candidate would get it, placeholders filled in. */
  previewApplicationEmail: async (
    jobId: string,
    appId: string,
    body: MessageBody,
  ): Promise<{ subject: string; body: string }> => {
    const { data } = await apiClient.post<ApiResponse<{ subject?: string; body?: string }>>(
      ENDPOINTS.jobs.applicationEmailPreview(jobId, appId),
      body,
    )
    return { subject: data.data.subject ?? '', body: data.data.body ?? '' }
  },

  cancelApplicationEmail: async (
    jobId: string,
    appId: string,
    messageId: string,
  ): Promise<void> => {
    await apiClient.delete(ENDPOINTS.jobs.applicationEmail(jobId, appId, messageId))
  },

  /**
   * Not in the API yet: sends teammates a copy of an email. The server writes
   * it from the saved message, so nothing in it can be changed on the way.
   */
  forwardApplicationEmail: async (
    jobId: string,
    appId: string,
    messageId: string,
    body: { user_ids: string[]; note?: string },
  ): Promise<void> => {
    await apiClient.post(ENDPOINTS.jobs.applicationEmailForward(jobId, appId, messageId), body)
  },

  /** Files uploaded to the application and not yet sent. */
  getApplicationAttachments: async (jobId: string, appId: string): Promise<Attachment[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiAttachment[]>>(
      ENDPOINTS.jobs.applicationAttachments(jobId, appId),
    )
    return (data.data ?? []).map(toAttachment)
  },

  /** Uploads one file (the server checks its type, size and content). */
  uploadApplicationAttachment: async (
    jobId: string,
    appId: string,
    file: File,
    options: { onUploadProgress?: (percent: number) => void; signal?: AbortSignal } = {},
  ): Promise<Attachment> => {
    const form = new FormData()
    form.append('file', file)
    const { data } = await apiClient.post<ApiResponse<ApiAttachment>>(
      ENDPOINTS.jobs.applicationAttachments(jobId, appId),
      // Sent as a form: the browser writes its type, with the boundary.
      form,
      options,
    )
    return toAttachment(data.data)
  },

  deleteApplicationAttachment: async (
    jobId: string,
    appId: string,
    attachmentId: string,
  ): Promise<void> => {
    await apiClient.delete(ENDPOINTS.jobs.applicationAttachment(jobId, appId, attachmentId))
  },

  getEmailTemplates: async (): Promise<EmailTemplate[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiEmailTemplate[]>>(
      ENDPOINTS.hiring.emailTemplates(),
    )
    return (data.data ?? []).map(toEmailTemplate)
  },

  saveEmailTemplate: async (id: string | null, body: EmailTemplateBody): Promise<EmailTemplate> => {
    const { data } = id
      ? await apiClient.put<ApiResponse<ApiEmailTemplate>>(ENDPOINTS.hiring.emailTemplate(id), body)
      : await apiClient.post<ApiResponse<ApiEmailTemplate>>(ENDPOINTS.hiring.emailTemplates(), body)
    return toEmailTemplate(data.data)
  },

  deleteEmailTemplate: async (id: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.hiring.emailTemplate(id))
  },

  /**
   * Not in the API yet, down to restoreSignature: the person's own email
   * signatures. Null where the API has none (staging answers 404).
   */
  getSignatures: async (): Promise<Signature[] | null> => {
    try {
      const { data } = await apiClient.get<ApiResponse<ApiSignature[]>>(
        ENDPOINTS.hiring.signatures(),
      )
      return (data.data ?? []).map(toSignature)
    } catch (error) {
      if (apiStatus(error) === 404) return null
      throw error
    }
  },

  saveSignature: async (id: string | null, body: SignatureBody): Promise<Signature> => {
    const { data } = id
      ? await apiClient.patch<ApiResponse<ApiSignature>>(ENDPOINTS.hiring.signature(id), body)
      : await apiClient.post<ApiResponse<ApiSignature>>(ENDPOINTS.hiring.signatures(), body)
    return toSignature(data.data)
  },

  deleteSignature: async (id: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.hiring.signature(id))
  },

  restoreSignature: async (id: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.hiring.signatureRestore(id), {})
  },

  getEmailSettings: async (): Promise<{ replyTo: string }> => {
    const { data } = await apiClient.get<ApiResponse<{ reply_to?: string }>>(
      ENDPOINTS.hiring.emailSettings(),
    )
    return { replyTo: data.data.reply_to ?? '' }
  },

  /**
   * The person's connected mailbox, or null where the API has no mailboxes yet
   * (staging answers 404), so nothing waits for a connection there.
   */
  getMailbox: async (): Promise<Mailbox | null> => {
    try {
      const { data } = await apiClient.get<ApiResponse<ApiMailbox>>(ENDPOINTS.hiring.mailbox())
      return toMailbox(data.data)
    } catch (error) {
      if (apiStatus(error) === 404) return null
      throw error
    }
  },

  /**
   * Not in the API yet. The mock answers at once; the real flow is expected to
   * go through Google's or Microsoft's consent screen first.
   */
  connectMailbox: async (provider: MailboxProvider): Promise<Mailbox> => {
    const { data } = await apiClient.post<ApiResponse<ApiMailbox>>(ENDPOINTS.hiring.mailbox(), {
      provider,
    })
    return toMailbox(data.data)
  },

  disconnectMailbox: async (): Promise<void> => {
    await apiClient.delete(ENDPOINTS.hiring.mailbox())
  },

  setEmailSettings: async (replyTo: string): Promise<{ replyTo: string }> => {
    const { data } = await apiClient.put<ApiResponse<{ reply_to?: string }>>(
      ENDPOINTS.hiring.emailSettings(),
      { reply_to: replyTo },
    )
    return { replyTo: data.data.reply_to ?? '' }
  },

  /**
   * Not in the API yet: the resume as the server reads it. Null where there's
   * none (staging answers 404), so the panel says there's no parsed version.
   */
  getParsedResume: async (jobId: string, appId: string): Promise<ParsedResume | null> => {
    try {
      const { data } = await apiClient.get<ApiResponse<ApiParsedResume>>(
        ENDPOINTS.jobs.applicationParsedResume(jobId, appId),
      )
      return data.data ? toParsedResume(data.data) : null
    } catch (error) {
      if (apiStatus(error) === 404) return null
      throw error
    }
  },

  getApplicationInterviews: async (jobId: string, appId: string): Promise<Interview[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiInterview[]>>(
      ENDPOINTS.jobs.applicationInterviews(jobId, appId),
    )
    return (data.data ?? []).map(toInterview)
  },

  scheduleInterview: async (
    jobId: string,
    appId: string,
    body: InterviewBody,
  ): Promise<Interview> => {
    const { data } = await apiClient.post<ApiResponse<ApiInterview>>(
      ENDPOINTS.jobs.applicationInterviews(jobId, appId),
      body,
    )
    return toInterview(data.data)
  },

  /** Reschedules or edits an interview. Only what is sent changes. */
  updateInterview: async (
    jobId: string,
    appId: string,
    interviewId: string,
    body: Partial<InterviewBody>,
  ): Promise<Interview> => {
    const { data } = await apiClient.patch<ApiResponse<ApiInterview>>(
      ENDPOINTS.jobs.applicationInterview(jobId, appId, interviewId),
      body,
    )
    return toInterview(data.data)
  },

  /** Cancels or completes: `notify` also emails the candidate a cancellation. */
  closeInterview: async (
    jobId: string,
    appId: string,
    interviewId: string,
    action: 'cancel' | 'complete',
    body?: { note?: string; notify?: boolean },
  ): Promise<Interview> => {
    const { data } = await apiClient.post<ApiResponse<ApiInterview>>(
      `${ENDPOINTS.jobs.applicationInterview(jobId, appId, interviewId)}/${action}`,
      body ?? {},
    )
    return toInterview(data.data)
  },

  /** Not in the API yet: brings a cancelled event back, or reminds everyone about one. */
  followUpInterview: async (
    jobId: string,
    appId: string,
    interviewId: string,
    action: 'restore' | 'remind',
  ): Promise<void> => {
    await apiClient.post(
      `${ENDPOINTS.jobs.applicationInterview(jobId, appId, interviewId)}/${action}`,
      {},
    )
  },

  /**
   * Not in the API yet, down to saveAvailability: booking links and hours
   * (lib/applications/events.ts). Null where the API has none (staging answers
   * 404), so nothing offers to send one there.
   */
  getSentLinks: async (jobId: string, appId: string): Promise<SentLink[] | null> => {
    try {
      const { data } = await apiClient.get<ApiResponse<ApiSentLink[]>>(
        ENDPOINTS.jobs.applicationBookingLinks(jobId, appId),
      )
      return (data.data ?? []).map(toSentLink)
    } catch (error) {
      if (apiStatus(error) === 404) return null
      throw error
    }
  },

  /** Records a link as sent to a candidate; the email that carries it goes on its own. */
  addSentLink: async (jobId: string, appId: string, linkId: string): Promise<SentLink> => {
    const { data } = await apiClient.post<ApiResponse<ApiSentLink>>(
      ENDPOINTS.jobs.applicationBookingLinks(jobId, appId),
      { link_id: linkId },
    )
    return toSentLink(data.data)
  },

  changeSentLink: async (
    jobId: string,
    appId: string,
    sentId: string,
    action: 'cancel' | 'restore' | 'remind',
    note?: string,
  ): Promise<void> => {
    await apiClient.post(
      `${ENDPOINTS.jobs.applicationBookingLink(jobId, appId, sentId)}/${action}`,
      { note },
    )
  },

  getBookingLinks: async (): Promise<BookingLink[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiBookingLink[]>>(
      ENDPOINTS.hiring.bookingLinks(),
    )
    return (data.data ?? []).map(toBookingLink)
  },

  createBookingLink: async (body: BookingLinkBody): Promise<BookingLink> => {
    const { data } = await apiClient.post<ApiResponse<ApiBookingLink>>(
      ENDPOINTS.hiring.bookingLinks(),
      body,
    )
    return toBookingLink(data.data)
  },

  updateBookingLink: async (id: string, body: BookingLinkBody): Promise<BookingLink> => {
    const { data } = await apiClient.patch<ApiResponse<ApiBookingLink>>(
      ENDPOINTS.hiring.bookingLink(id),
      body,
    )
    return toBookingLink(data.data)
  },

  getAvailability: async (): Promise<Availability | null> => {
    const { data } = await apiClient.get<ApiResponse<ApiAvailability | null>>(
      ENDPOINTS.hiring.availability(),
    )
    return toAvailability(data.data)
  },

  saveAvailability: async (availability: Availability): Promise<Availability | null> => {
    const { data } = await apiClient.put<ApiResponse<ApiAvailability>>(
      ENDPOINTS.hiring.availability(),
      availability,
    )
    return toAvailability(data.data)
  },

  getApplicationOffers: async (jobId: string, appId: string): Promise<Offer[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiOffer[]>>(
      ENDPOINTS.jobs.applicationOffers(jobId, appId),
    )
    return (data.data ?? []).map(toOffer)
  },

  withdrawOffer: async (jobId: string, appId: string, offerId: string): Promise<void> => {
    await apiClient.post(`${ENDPOINTS.jobs.applicationOffer(jobId, appId, offerId)}/withdraw`)
  },

  getOfferAudit: async (jobId: string, appId: string, offerId: string): Promise<OfferEvent[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiOfferEvent[]>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, offerId)}/audit`,
    )
    return (data.data ?? []).map(toOfferEvent)
  },

  /** A link to the signed PDF of an offer. It works for five minutes. */
  getOfferDocumentLink: async (
    jobId: string,
    appId: string,
    offerId: string,
  ): Promise<ApiFileLink> => {
    const { data } = await apiClient.get<ApiResponse<ApiFileLink>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, offerId)}/document`,
    )
    return data.data
  },

  getOfferTemplates: async (): Promise<OfferTemplate[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiOfferTemplate[]>>(
      ENDPOINTS.hiring.offerTemplates(),
    )
    return (data.data ?? []).map(toOfferTemplate)
  },

  saveOfferTemplate: async (
    id: string | null,
    body: { name: string; body: string },
  ): Promise<OfferTemplate> => {
    const { data } = id
      ? await apiClient.put<ApiResponse<ApiOfferTemplate>>(ENDPOINTS.hiring.offerTemplate(id), body)
      : await apiClient.post<ApiResponse<ApiOfferTemplate>>(ENDPOINTS.hiring.offerTemplates(), body)
    return toOfferTemplate(data.data)
  },

  deleteOfferTemplate: async (id: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.hiring.offerTemplate(id))
  },

  /**
   * Contracts: the offers above with their document, fields and signers. Not in
   * the API yet beyond the offer itself (lib/contracts/contract.ts), down to
   * undoContract.
   */
  getContracts: async (jobId: string, appId: string): Promise<Contract[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiContract[]>>(
      ENDPOINTS.jobs.applicationOffers(jobId, appId),
    )
    return (data.data ?? []).map(toContract)
  },

  createContract: async (jobId: string, appId: string, body: ContractBody): Promise<Contract> => {
    const { data } = await apiClient.post<ApiResponse<ApiContract>>(
      ENDPOINTS.jobs.applicationOffers(jobId, appId),
      { body: '', ...body },
    )
    return toContract(data.data)
  },

  updateContract: async (
    { jobId, appId, id }: ContractRef,
    body: ContractBody,
  ): Promise<Contract> => {
    const { data } = await apiClient.patch<ApiResponse<ApiContract>>(
      ENDPOINTS.jobs.applicationOffer(jobId, appId, id),
      body,
    )
    return toContract(data.data)
  },

  discardContract: async ({ jobId, appId, id }: ContractRef): Promise<void> => {
    await apiClient.delete(ENDPOINTS.jobs.applicationOffer(jobId, appId, id))
  },

  uploadContractFile: async (
    { jobId, appId, id }: ContractRef,
    file: File,
    options: { onUploadProgress?: (percent: number) => void; signal?: AbortSignal } = {},
  ): Promise<ContractFile> => {
    const form = new FormData()
    form.append('file', file)
    const { data } = await apiClient.post<ApiResponse<NonNullable<ApiContractDocument['file']>>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/file`,
      form,
      options,
    )
    return toContractFile(data.data)
  },

  sendContract: async (
    { jobId, appId, id }: ContractRef,
    body: { email?: MessageBody; expires_in_days?: number },
  ): Promise<Contract> => {
    const { data } = await apiClient.post<ApiResponse<ApiContract>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/send`,
      body,
    )
    return toContract(data.data)
  },

  withdrawContract: async (
    { jobId, appId, id }: ContractRef,
    body: { reason: string; note?: string },
  ): Promise<Contract> => {
    const { data } = await apiClient.post<ApiResponse<ApiContract>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/withdraw`,
      body,
    )
    return toContract(data.data)
  },

  /** Back to the version the candidate was sent. */
  revertContract: async ({ jobId, appId, id }: ContractRef): Promise<Contract> => {
    const { data } = await apiClient.post<ApiResponse<ApiContract>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/revert`,
    )
    return toContract(data.data)
  },

  /** Asks teammates to sign, by name or email address. */
  requestSignatures: async (
    { jobId, appId, id }: ContractRef,
    people: ReadonlyArray<string>,
  ): Promise<Contract> => {
    const { data } = await apiClient.post<ApiResponse<ApiContract>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/signers`,
      { people },
    )
    return toContract(data.data)
  },

  /** Gives a signer another address and sends them the invitation again. */
  updateSigner: async (
    { jobId, appId, id }: ContractRef,
    signerId: string,
    email: string,
  ): Promise<Contract> => {
    const { data } = await apiClient.patch<ApiResponse<ApiContract>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/signers/${encodeURIComponent(signerId)}`,
      { email },
    )
    return toContract(data.data)
  },

  /** Takes one signer off, or without one, cancels the whole request. */
  removeSigners: async (
    { jobId, appId, id }: ContractRef,
    signerId?: string,
  ): Promise<Contract> => {
    const { data } = await apiClient.delete<ApiResponse<ApiContract>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/signers${
        signerId ? `/${encodeURIComponent(signerId)}` : ''
      }`,
    )
    return toContract(data.data)
  },

  /** Reminds one signer, or everyone who hasn't signed. */
  remindSigners: async (
    { jobId, appId, id }: ContractRef,
    signerId?: string,
  ): Promise<Contract> => {
    const { data } = await apiClient.post<ApiResponse<ApiContract>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/reminders`,
      signerId ? { signer_ids: [signerId] } : {},
    )
    return toContract(data.data)
  },

  undoContract: async ({ jobId, appId, id }: ContractRef, undoId: string): Promise<Contract> => {
    const { data } = await apiClient.post<ApiResponse<ApiContract>>(
      `${ENDPOINTS.jobs.applicationOffer(jobId, appId, id)}/undo`,
      { undo_id: undoId },
    )
    return toContract(data.data)
  },

  getContractTemplates: async (): Promise<ContractTemplate[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiContractTemplate[]>>(
      ENDPOINTS.hiring.offerTemplates(),
    )
    return (data.data ?? []).map(toContractTemplate)
  },

  saveContractTemplate: async (body: ContractTemplateBody): Promise<ContractTemplate> => {
    const { data } = await apiClient.post<ApiResponse<ApiContractTemplate>>(
      ENDPOINTS.hiring.offerTemplates(),
      body,
    )
    return toContractTemplate(data.data)
  },

  /** An offer by the token in its link. Opening it is recorded as a view. */
  getPublicOffer: async (token: string): Promise<PublicOffer | null> => {
    try {
      const { data } = await apiClient.get<ApiResponse<ApiPublicOffer>>(
        ENDPOINTS.public.offer(token),
      )
      return toPublicOffer(data.data)
    } catch (error) {
      if (isGone(error)) return null
      throw error
    }
  },

  /** Signs with a typed full name and the consent. The date is the server's. */
  signPublicOffer: async (
    token: string,
    // `values` is not in the API yet: what went in the contract's fields.
    body: { full_name: string; consent: boolean; values?: FieldValues },
  ): Promise<PublicOffer> => {
    const { data } = await apiClient.post<ApiResponse<ApiPublicOffer>>(
      ENDPOINTS.public.offerSign(token),
      body,
    )
    return toPublicOffer(data.data)
  },

  /** `message` is not in the API yet. */
  declinePublicOffer: async (token: string, reason?: string, message?: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.public.offerDecline(token), { reason, message })
  },

  /** A link to the signed PDF. It works for five minutes. */
  getPublicOfferDocument: async (token: string): Promise<ApiFileLink> => {
    const { data } = await apiClient.get<ApiResponse<ApiFileLink>>(
      ENDPOINTS.public.offerDocument(token),
    )
    return data.data
  },

  /** The job's pipeline: its stages in order, each with how many applications it holds. */
  getStages: async (jobId: string): Promise<PipelineStage[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiStage[]>>(ENDPOINTS.jobs.stages(jobId))
    return (data.data ?? []).map(toStage)
  },

  /** Adds a custom stage before Hired. Returns the new stage. */
  createStage: async (jobId: string, name: string): Promise<PipelineStage> => {
    const { data } = await apiClient.post<ApiResponse<ApiStage>>(ENDPOINTS.jobs.stages(jobId), {
      name,
    })
    return toStage(data.data)
  },

  renameStage: async (jobId: string, stageId: string, name: string): Promise<PipelineStage[]> => {
    const { data } = await apiClient.patch<ApiResponse<ApiStage[]>>(
      ENDPOINTS.jobs.stage(jobId, stageId),
      { name },
    )
    return (data.data ?? []).map(toStage)
  },

  /** Removes a custom stage. The server refuses while applications are in it. */
  deleteStage: async (jobId: string, stageId: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.jobs.stage(jobId, stageId))
  },

  /** Puts the open stages in this order. */
  reorderStages: async (jobId: string, stageIds: string[]): Promise<PipelineStage[]> => {
    const { data } = await apiClient.put<ApiResponse<ApiStage[]>>(
      ENDPOINTS.jobs.stagesOrder(jobId),
      { stage_ids: stageIds },
    )
    return (data.data ?? []).map(toStage)
  },

  /**
   * Moves an application to a stage. Hired and Disqualified decide it, and
   * Disqualified needs a reason code.
   */
  moveApplicationStage: async (
    jobId: string,
    appId: string,
    body: {
      stage_id: string
      reason?: string
      note?: string
      message?: MessageBody
      /** Not in the API yet: false sends no email at all. */
      notify?: boolean
      /** Lets a rejection email still waiting go out, which moving them back would stop. */
      keep_email?: boolean
    },
  ): Promise<ApiApplicationResult & { stage_id?: string }> => {
    const { data } = await apiClient.post<
      ApiResponse<ApiApplicationResult & { stage_id?: string }>
    >(ENDPOINTS.jobs.applicationStage(jobId, appId), body)
    return data.data
  },

  /**
   * The chosen candidates as a file, in this order. The server needs the
   * `job.export` permission and records who exported whom.
   */
  exportApplications: async (
    jobId: string,
    ids: string[],
    format: 'csv' | 'json',
  ): Promise<string> => {
    const { data } = await apiClient.post<string>(
      ENDPOINTS.jobs.applicationsExport(jobId),
      { application_ids: ids, format },
      // A file: keep it as the text it is.
      { responseType: 'text' },
    )
    if (format === 'csv') return data
    // JSON comes in the usual envelope; the file is only the rows.
    return JSON.stringify((JSON.parse(data) as ApiResponse<unknown>).data, null, 2)
  },

  /** Moves several applications at once. Each answers on its own: some may be refused. */
  bulkMoveStage: async (
    jobId: string,
    body: {
      application_ids: string[]
      stage_id: string
      reason?: string
      note?: string
      message?: MessageBody
      notify?: boolean
    },
  ): Promise<Array<{ applicationId: string; ok: boolean; reason: string }>> => {
    const { data } = await apiClient.post<
      ApiResponse<Array<{ application_id?: string; ok?: boolean; reason?: string }>>
    >(ENDPOINTS.jobs.bulkStage(jobId), body)
    return (data.data ?? []).map((item) => ({
      applicationId: item.application_id ?? '',
      ok: item.ok ?? false,
      reason: item.reason ?? '',
    }))
  },

  getApplicationNotes: async (jobId: string, appId: string): Promise<NoteList> => {
    const { data } = await apiClient.get<ApiResponse<ApiNote[]> & { meta?: { full?: boolean } }>(
      ENDPOINTS.jobs.applicationNotes(jobId, appId),
    )
    return { notes: (data.data ?? []).map(toNote), full: data.meta?.full === true }
  },

  addApplicationNote: async (jobId: string, appId: string, note: NoteBody): Promise<Note> => {
    const { data } = await apiClient.post<ApiResponse<ApiNote>>(
      ENDPOINTS.jobs.applicationNotes(jobId, appId),
      noteFields(note),
    )
    return toNote(data.data)
  },

  editApplicationNote: async (
    jobId: string,
    appId: string,
    noteId: string,
    note: NoteBody,
  ): Promise<Note> => {
    const { data } = await apiClient.patch<ApiResponse<ApiNote>>(
      ENDPOINTS.jobs.applicationNote(jobId, appId, noteId),
      noteFields(note),
    )
    return toNote(data.data)
  },

  /** Not in the API yet, down to getNoteFileLink: Undo after a delete, what was seen, and files. */
  restoreApplicationNote: async (jobId: string, appId: string, noteId: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.jobs.applicationNoteRestore(jobId, appId, noteId), {})
  },

  readApplicationNotes: async (jobId: string, appId: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.jobs.applicationNotesRead(jobId, appId), {})
  },

  uploadNoteFile: async (jobId: string, appId: string, file: File): Promise<Attachment> => {
    const form = new FormData()
    form.append('file', file)
    const { data } = await apiClient.post<ApiResponse<ApiAttachment>>(
      ENDPOINTS.jobs.applicationNoteFiles(jobId, appId),
      form,
    )
    return toAttachment(data.data)
  },

  getNoteFileLink: async (jobId: string, appId: string, fileId: string): Promise<ApiFileLink> => {
    const { data } = await apiClient.get<ApiResponse<ApiFileLink>>(
      ENDPOINTS.jobs.applicationNoteFile(jobId, appId, fileId),
    )
    return data.data
  },

  deleteApplicationNote: async (jobId: string, appId: string, noteId: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.jobs.applicationNote(jobId, appId, noteId))
  },

  /** The company's tags. */
  getTags: async (): Promise<Tag[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiTag[]>>(ENDPOINTS.hiring.tags())
    return (data.data ?? []).map(toTag)
  },

  createTag: async (body: { name: string; color: string }): Promise<Tag> => {
    const { data } = await apiClient.post<ApiResponse<ApiTag>>(ENDPOINTS.hiring.tags(), body)
    return toTag(data.data)
  },

  deleteTag: async (tagId: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.hiring.tag(tagId))
  },

  /** Replaces an application's tags with these. Returns the tags it now has. */
  setApplicationTags: async (jobId: string, appId: string, tagIds: string[]): Promise<Tag[]> => {
    const { data } = await apiClient.put<ApiResponse<ApiTag[]>>(
      ENDPOINTS.jobs.applicationTags(jobId, appId),
      { tag_ids: tagIds },
    )
    return (data.data ?? []).map(toTag)
  },

  /** Replaces who looks after an application with these. Returns their ids. */
  setAssignees: async (jobId: string, appId: string, userIds: string[]): Promise<string[]> => {
    const { data } = await apiClient.put<ApiResponse<string[]>>(
      ENDPOINTS.jobs.applicationAssignees(jobId, appId),
      { user_ids: userIds },
    )
    return data.data ?? []
  },

  /** Changes a candidate's name, email and phone. Not in the API yet, down to restoreApplication. */
  editApplication: async (
    jobId: string,
    appId: string,
    fields: CandidateFields,
  ): Promise<ApplicantDetail> => {
    const { data } = await apiClient.patch<ApiResponse<ApiApplicationDetail>>(
      ENDPOINTS.jobs.application(jobId, appId),
      fields,
    )
    return toApplicantDetail(data.data)
  },

  /** Moves an application to another job, into its first stage. */
  changeApplicationJob: async (jobId: string, appId: string, toJobId: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.jobs.applicationJob(jobId, appId), { job_id: toJobId })
  },

  /** Adds a copy of an application to another job's first stage. Answers with the copy's id. */
  copyApplication: async (jobId: string, appId: string, toJobId: string): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<{ id: string }>>(
      ENDPOINTS.jobs.applicationCopy(jobId, appId),
      { job_id: toJobId },
    )
    return data.data.id
  },

  /** Undo of that move, asked of the job they are in now: back as they were. */
  undoApplicationJob: async (jobId: string, appId: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.jobs.applicationJob(jobId, appId))
  },

  deleteApplication: async (jobId: string, appId: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.jobs.application(jobId, appId))
  },

  restoreApplication: async (jobId: string, appId: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.jobs.applicationRestore(jobId, appId), {})
  },

  /** Replaces what the team added to the contact details. Not in the API yet. */
  setContactInfo: async (
    jobId: string,
    appId: string,
    items: ReadonlyArray<ContactInfo>,
  ): Promise<ContactInfo[]> => {
    const { data } = await apiClient.put<ApiResponse<ApiContactInfo[]>>(
      ENDPOINTS.jobs.applicationContactInfo(jobId, appId),
      { contact_info: items.map(({ id, kind, value }) => ({ id, type: kind, value })) },
    )
    return toContactInfo(data.data ?? []) ?? []
  },

  followApplication: async (jobId: string, appId: string, follow: boolean): Promise<void> => {
    const url = ENDPOINTS.jobs.applicationFollow(jobId, appId)
    if (follow) await apiClient.put(url)
    else await apiClient.delete(url)
  },

  /** One page of an application's timeline, newest first. */
  getApplicationActivity: async (
    jobId: string,
    appId: string,
    cursor?: string,
  ): Promise<{ items: ActivityItem[]; nextCursor?: string }> => {
    const { data } = await apiClient.get<ApiResponse<ApiActivityPage>>(
      ENDPOINTS.jobs.applicationActivity(jobId, appId),
      { params: cursor ? { cursor } : undefined },
    )
    return {
      items: (data.data.items ?? []).map(toActivity),
      nextCursor: data.data.next_cursor || undefined,
    }
  },

  getDisqualificationReasons: async (): Promise<DisqualifyReason[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiReason[]>>(
      ENDPOINTS.hiring.disqualificationReasons(),
    )
    return (data.data ?? []).map(toReason)
  },

  /** The gates that apply to the job, with where each stands. */
  getComplianceGates: async (jobId: string): Promise<ApiGate[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiGate[]>>(ENDPOINTS.jobs.compliance(jobId))
    return data.data ?? []
  },

  /** Confirms or withdraws a gate. The company's confirmation is logged against the caller. */
  confirmComplianceGate: async (
    jobId: string,
    gateId: string,
    confirmed: boolean,
    revision?: number,
  ): Promise<ApiGate[]> => {
    const gates = await changeJob<ApiGate[]>(jobId, revision, (config) =>
      apiClient.put(ENDPOINTS.jobs.complianceGate(jobId, gateId), { confirmed }, config),
    )
    return gates ?? []
  },

  /** The job's screening rules. A rule flags a candidate for a person to review; it never rejects. */
  getScreeningRules: async (jobId: string): Promise<ApiRulesView> => {
    const { data } = await apiClient.get<ApiResponse<ApiRulesView>>(
      ENDPOINTS.jobs.disqualificationRules(jobId),
    )
    return data.data
  },

  /** Replaces a draft's screening rules. */
  setScreeningRules: async (
    jobId: string,
    body: ApiRulesBody,
    revision?: number,
  ): Promise<ApiRulesView> => {
    return changeJob<ApiRulesView>(jobId, revision, (config) =>
      apiClient.put(ENDPOINTS.jobs.disqualificationRules(jobId), body, config),
    )
  },

  /** Replaces the places the job is open to. Returns the job, carrying the market warnings. */
  setJobMarkets: async (
    jobId: string,
    body: ApiMarketsBody,
    revision?: number,
  ): Promise<ApiJobView> => {
    return changeJob<ApiJobView>(jobId, revision, (config) =>
      apiClient.put(ENDPOINTS.jobs.markets(jobId), body, config),
    )
  },

  /** The public link and the share links of a published job. */
  getShareKit: async (jobId: string): Promise<ApiShareKit> => {
    const { data } = await apiClient.get<ApiResponse<ApiShareKit>>(ENDPOINTS.jobs.shareKit(jobId))
    return data.data
  },

  /** Records that the user saw the duplicate-job warning and kept going. */
  dismissDuplicateWarning: async (jobId: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.jobs.dismissDuplicates(jobId))
  },

  /** What the company must have on file before it can publish. */
  getCompanySetup: async (): Promise<ApiCompanySetup> => {
    const { data } = await apiClient.get<ApiResponse<ApiCompanySetup>>(
      ENDPOINTS.organization.agreements(),
    )
    return data.data
  },

  /** Accepts the data processing agreement. `version` is the one `getCompanySetup` asked for. */
  acceptAgreements: async (version: string): Promise<ApiCompanySetup> => {
    const { data } = await apiClient.post<ApiResponse<ApiCompanySetup>>(
      ENDPOINTS.organization.agreements(),
      { version },
    )
    return data.data
  },

  recordDpia: async (body: ApiDpiaBody): Promise<ApiCompanySetup> => {
    const { data } = await apiClient.put<ApiResponse<ApiCompanySetup>>(
      ENDPOINTS.organization.dpia(),
      body,
    )
    return data.data
  },

  setPrivacyContact: async (body: ApiPrivacyContactBody): Promise<ApiCompanySetup> => {
    const { data } = await apiClient.put<ApiResponse<ApiCompanySetup>>(
      ENDPOINTS.organization.privacyContact(),
      body,
    )
    return data.data
  },

  /** Where the company's verification (KYB) stands. */
  getKyb: async (): Promise<ApiKybState> => {
    const { data } = await apiClient.get<ApiResponse<ApiKybState>>(
      ENDPOINTS.organization.verification(),
    )
    return data.data
  },

  /** First submission, or a full resubmission after a failure. */
  submitKyb: async (body: ApiKybSubmitBody): Promise<ApiKybState> => {
    const { data } = await apiClient.post<ApiResponse<ApiKybState>>(
      ENDPOINTS.organization.verification(),
      body,
    )
    return data.data
  },

  /** Individuals: asks for a new manual review after a rejection (an empty body). */
  requestKybReview: async (): Promise<ApiKybState> => {
    const { data } = await apiClient.post<ApiResponse<ApiKybState>>(
      ENDPOINTS.organization.verification(),
      {},
    )
    return data.data
  },

  /** Light retry after number_not_found or name_mismatch; country and address are reused. */
  retryKyb: async (body: ApiKybRetryBody): Promise<ApiKybState> => {
    const { data } = await apiClient.post<ApiResponse<ApiKybState>>(
      ENDPOINTS.organization.verificationRetry(),
      body,
    )
    return data.data
  },

  /** Clears the registration number and identifiers; name and address stay. Back to not_started. */
  changeKybCountry: async (countryCode: string): Promise<ApiKybState> => {
    const { data } = await apiClient.post<ApiResponse<ApiKybState>>(
      ENDPOINTS.organization.verificationChangeCountry(),
      { country_code: countryCode },
    )
    return data.data
  },

  /** Accepts an address_mismatch warning, saying whether the address is registered or trading. */
  confirmKybAddress: async (addressType: 'registered' | 'trading'): Promise<ApiKybState> => {
    const { data } = await apiClient.post<ApiResponse<ApiKybState>>(
      ENDPOINTS.organization.verificationConfirmAddress(),
      { address_type: addressType },
    )
    return data.data
  },

  /** One-click fix for a name_mismatch: the registry's legal name replaces what was typed. */
  confirmKybName: async (): Promise<ApiKybState> => {
    const { data } = await apiClient.post<ApiResponse<ApiKybState>>(
      ENDPOINTS.organization.verificationConfirmName(),
    )
    return data.data
  },

  /** Company-level switches. Automated screening is off until the legal contact turns it on. */
  getHiringSettings: async (): Promise<ApiHiringSettings> => {
    const { data } = await apiClient.get<ApiResponse<ApiHiringSettings>>(
      ENDPOINTS.hiring.settings(),
    )
    return data.data
  },

  setAutomatedScreening: async (enabled: boolean): Promise<ApiHiringSettings> => {
    const { data } = await apiClient.put<ApiResponse<ApiHiringSettings>>(
      ENDPOINTS.hiring.settings(),
      { automated_screening_enabled: enabled },
    )
    return data.data
  },

  /** Whether rejected candidates are blocked from reapplying, and whether they are emailed. */
  getApplicantSettings: async (): Promise<ApiApplicantSettings> => {
    const { data } = await apiClient.get<ApiResponse<ApiApplicantSettings>>(
      ENDPOINTS.hiring.applicantSettings(),
    )
    return data.data
  },

  setApplicantSettings: async (body: ApiApplicantSettingsBody): Promise<ApiApplicantSettings> => {
    const { data } = await apiClient.put<ApiResponse<ApiApplicantSettings>>(
      ENDPOINTS.hiring.applicantSettings(),
      body,
    )
    return data.data
  },

  // No jobs endpoints yet — resolves with local fixtures so the query layer and
  // screens are already shaped for the real call.
  /**
   * Every job the caller may see that matches the query, as the screens show
   * them. The list endpoint pages by cursor; the pages are followed to the end
   * because the tab counts and the local filters need the whole set.
   */
  getJobs: async (query: JobListQuery = {}): Promise<Job[]> => {
    const [rows, people] = await Promise.all([allJobRows(query), peopleById()])
    return rows.map((row) => toJob(row, { people }))
  },

  /** Company job-details templates, pinned first. */
  getJobTemplates: async (): Promise<JobTemplate[]> => {
    const [templates, people, departments, me] = await Promise.all([
      apiClient.get<ApiResponse<ApiTemplate[]>>(ENDPOINTS.hiring.templates(), {
        params: { kind: 'job_details' },
      }),
      peopleById(),
      requests.listDepartments(),
      requests.getHiringMe(),
    ])
    const lookups = {
      people,
      departments: new Map(departments.map((item) => [item.id ?? '', item.name ?? ''])),
      me: me.user_id,
    }
    return (
      (templates.data.data ?? [])
        // The caller's personal default is not a company template: it cannot
        // be renamed, pinned, duplicated or exported.
        .filter((row) => !row.is_default)
        .map((row) => toTemplate(row, lookups))
    )
  },
  /** The signed-in person in the hiring workspace: their permissions and their company. */
  getHiringMe: async (): Promise<ApiHiringMe> => {
    const { data } = await apiClient.get<ApiResponse<ApiHiringMe>>(ENDPOINTS.hiring.me())
    return data.data ?? {}
  },

  /** How many jobs there are in each status, for the tabs. */
  getJobCounts: async (): Promise<Record<JobStatus, number>> => {
    const { data } = await apiClient.get<ApiResponse<ApiJobCounts>>(ENDPOINTS.jobs.counts())
    return countsByStatus(data.data ?? {})
  },

  /** A single-job status change: pause, resume, close, reopen, archive, to-draft or publish. */
  transitionJob: async (id: string, action: string, revision?: number): Promise<void> => {
    await changeJob(id, revision, (config) =>
      apiClient.post<ApiResponse<unknown>>(
        ENDPOINTS.jobs.transition(id, action),
        undefined,
        config,
      ),
    )
  },

  /** Pause, resume, close, reopen, archive or move to draft for up to 100 jobs; not all-or-nothing. */
  bulkJobs: async (action: string, ids: string[]): Promise<ApiBulkResult> => {
    const { data } = await apiClient.post<{ data: ApiBulkResult }>(ENDPOINTS.jobs.bulk(), {
      action,
      ids,
    })
    return data.data
  },

  /** Copies a job into a new draft owned by the caller, and returns the copy's id. */
  duplicateJob: async (id: string): Promise<string> => {
    const { data } = await apiClient.post<ApiResponse<{ id?: string }>>(
      ENDPOINTS.jobs.duplicate(id),
    )
    return data.data?.id ?? ''
  },

  /** The job's hiring team. The creator always has access and is not listed. */
  getJobMembers: async (id: string): Promise<ApiJobMember[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiJobMember[]>>(ENDPOINTS.jobs.members(id))
    return data.data ?? []
  },

  /**
   * Replaces a job's hiring team. The creator already has access and must not
   * be listed; the API refuses them.
   */
  setJobMembers: async (
    id: string,
    members: { userId: string; role: JobMemberRole }[],
    revision?: number,
  ): Promise<void> => {
    const body = {
      members: members.map((member) => ({ user_id: member.userId, role: member.role })),
    }
    await changeJob(id, revision, (config) =>
      apiClient.put<ApiResponse<unknown>>(ENDPOINTS.jobs.members(id), body, config),
    )
  },

  /** Only drafts can be deleted; the API answers 409 for anything else. */
  deleteJob: async (id: string, revision?: number): Promise<void> => {
    await changeJob(id, revision, (config) =>
      apiClient.delete<ApiResponse<unknown>>(ENDPOINTS.jobs.one(id), config),
    )
  },

  /** The compliance check for a job: what would stop it publishing, and what to look at. Writes nothing. */
  getPublishCheck: async (id: string): Promise<ApiPublishCheck> => {
    const { data } = await apiClient.get<ApiResponse<ApiPublishCheck>>(
      ENDPOINTS.jobs.publishCheck(id),
    )
    return data.data ?? {}
  },

  /** Publishes the job. The API refuses a blocked job with 422 and every issue in the error. */
  publishJob: async (id: string, revision?: number): Promise<ApiPublishResult> => {
    const result = await changeJob<ApiPublishResult>(id, revision, (config) =>
      apiClient.post(ENDPOINTS.jobs.publish(id), undefined, config),
    )
    return result ?? {}
  },

  getJob: async (id: string): Promise<ApiJobView> => {
    const { data } = await apiClient.get<ApiResponse<ApiJobView>>(ENDPOINTS.jobs.one(id))
    return data.data
  },

  /** A new draft. Every field is optional; `template_id` counts as a use of that template. */
  createJob: async (body: ApiJobBody): Promise<ApiJobView> => {
    const { data } = await apiClient.post<ApiResponse<ApiJobView>>(ENDPOINTS.jobs.list(), body)
    return data.data
  },

  /** Saves whichever fields are sent; nothing is required of a draft. */
  updateJob: async (id: string, body: ApiJobBody, revision?: number): Promise<ApiJobView> => {
    return changeJob<ApiJobView>(id, revision, (config) =>
      apiClient.patch(ENDPOINTS.jobs.one(id), body, config),
    )
  },

  /** Saves the details step as finished, which is when the API checks it is complete. */
  completeJobDetails: async (
    id: string,
    body: ApiJobBody,
    revision?: number,
  ): Promise<ApiJobView> => {
    return changeJob<ApiJobView>(id, revision, (config) =>
      apiClient.put(ENDPOINTS.jobs.details(id), body, config),
    )
  },

  /** An empty date clears it; a past date is refused. */
  setJobClosingDate: async (id: string, closingDate: string, revision?: number): Promise<void> => {
    await changeJob(id, revision, (config) =>
      apiClient.patch<ApiResponse<unknown>>(
        ENDPOINTS.jobs.one(id),
        { closing_date: closingDate },
        config,
      ),
    )
  },

  /** CSV by default; `json` returns the same rows as the jobs list. */
  exportJobs: async (options: {
    ids?: string[]
    status?: string[]
    format?: 'csv' | 'json'
  }): Promise<string> => {
    const { data } = await apiClient.get<string>(ENDPOINTS.jobs.export(), {
      params: {
        ...(options.ids?.length ? { ids: options.ids.join(',') } : {}),
        ...(options.status?.length ? { status: options.status.join(',') } : {}),
        ...(options.format === 'json' ? { format: 'json' } : {}),
      },
      // The body is a file, not an envelope: keep it as the text it is.
      responseType: 'text',
    })
    return data
  },

  /** Rename or pin a company template. A name already taken answers 400. */
  updateTemplate: async (
    id: string,
    change: { name?: string; pinned?: boolean },
  ): Promise<void> => {
    await apiClient.patch(ENDPOINTS.hiring.template(id), change)
  },

  /** Without a name the copy is called "<name> (copy)". */
  duplicateTemplate: async (id: string, name?: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.hiring.templateDuplicate(id), name ? { name } : {})
  },

  exportTemplate: async (id: string): Promise<ApiTemplateExport> => {
    const { data } = await apiClient.get<ApiResponse<ApiTemplateExport>>(
      ENDPOINTS.hiring.templateExport(id),
    )
    return data.data
  },

  deleteTemplate: async (id: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.hiring.template(id))
  },

  /** The job's application form: its questions and special categories. */
  getApplicationForm: async (id: string): Promise<ApiApplicationForm> => {
    const { data } = await apiClient.get<ApiResponse<ApiApplicationForm>>(
      ENDPOINTS.jobs.applicationForm(id),
    )
    return data.data
  },

  /** Replaces the whole form, so every question is sent. Returns the saved form. */
  saveApplicationForm: async (
    id: string,
    body: ApiApplicationFormBody,
    revision?: number,
  ): Promise<ApiApplicationForm> => {
    return changeJob<ApiApplicationForm>(id, revision, (config) =>
      apiClient.put(ENDPOINTS.jobs.applicationForm(id), body, config),
    )
  },

  /** A company template made from an existing job. */
  saveJobAsTemplate: async (jobId: string, name: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.hiring.templates(), {
      kind: 'job_details',
      from_job_id: jobId,
      name,
    })
  },

  /** The workspace's members, for assigning and for the people filters. */
  listPeople: async (search?: string): Promise<JobManager[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiPerson[]>>(ENDPOINTS.hiring.people(), {
      params: search?.trim() ? { q: search.trim() } : undefined,
    })
    return (data.data ?? []).map(toManager)
  },

  getHiringCatalog: async (): Promise<ApiCatalog> => {
    const { data } = await apiClient.get<ApiResponse<ApiCatalog>>(ENDPOINTS.hiring.catalog())
    return data.data
  },

  listDepartments: async (): Promise<ApiDepartment[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiDepartment[]>>(
      ENDPOINTS.hiring.departments(),
    )
    return data.data ?? []
  },

  /** Names are unique ignoring case; an existing name returns the existing department. */
  createDepartment: async (name: string): Promise<ApiDepartment> => {
    const { data } = await apiClient.post<ApiResponse<ApiDepartment>>(
      ENDPOINTS.hiring.departments(),
      { name },
    )
    return data.data
  },

  listTimezones: async (): Promise<ApiTimezone[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiTimezone[]>>(ENDPOINTS.hiring.timezones())
    return data.data ?? []
  },

  searchSkills: async (search: string, limit = 20): Promise<ApiCatalogItem[]> => {
    const { data } = await apiClient.get<ApiResponse<ApiCatalogItem[]>>(ENDPOINTS.hiring.skills(), {
      params: { q: search, limit },
    })
    return data.data ?? []
  },

  getMe: async (): Promise<AuthMeData> => {
    const { data } = await apiClient.get<ApiResponse<AuthMeData>>(ENDPOINTS.auth.me())
    return data.data
  },

  getInvite: async (token: string): Promise<AuthInviteData> => {
    const { data } = await apiClient.get<ApiResponse<AuthInviteData>>(ENDPOINTS.auth.invite(token))
    return data.data
  },

  acceptInvite: async (payload: AuthAcceptInvitePayload): Promise<AuthSessionData> => {
    const { data } = await apiClient.post<ApiResponse<AuthSessionData>>(
      ENDPOINTS.auth.acceptInvite(),
      payload,
    )
    return data.data
  },

  enrollTotp: async (): Promise<AuthTotpEnrollData> => {
    const { data } = await apiClient.post<ApiResponse<AuthTotpEnrollData>>(
      ENDPOINTS.auth.totpEnroll(),
    )
    return data.data
  },

  confirmTotp: async (payload: AuthTotpConfirmPayload): Promise<void> => {
    await apiClient.post(ENDPOINTS.auth.totpConfirm(), payload)
  },

  disableTotp: async (payload: AuthTotpDisablePayload): Promise<void> => {
    await apiClient.post(ENDPOINTS.auth.totpDisable(), payload)
  },

  inviteTeammate: async (payload: OrganizationInvitePayload): Promise<OrganizationInviteData> => {
    const { data } = await apiClient.post<ApiResponse<OrganizationInviteData>>(
      ENDPOINTS.organizations.invites(),
      payload,
    )
    return data.data
  },

  // ── Product onboarding reference ──────────────────────────────────────────

  getCompanyRoles: async (): Promise<CompanyRole[]> => {
    const { data } = await apiClient.get<ApiResponse<CompanyRole[]>>(
      ENDPOINTS.onboarding.companyRoles(),
    )
    return data.data
  },

  getBusinessTypes: async (): Promise<BusinessType[]> => {
    const { data } = await apiClient.get<ApiResponse<BusinessType[]>>(
      ENDPOINTS.onboarding.businessTypes(),
    )
    return data.data
  },

  getOnboardingIndustries: async (): Promise<OnboardingIndustry[]> => {
    const { data } = await apiClient.get<ApiResponse<OnboardingIndustry[]>>(
      ENDPOINTS.onboarding.industries(),
    )
    return data.data
  },

  // ── Product onboarding steps ──────────────────────────────────────────────

  upsertProfile: async (payload: ProductProfilePayload): Promise<ProductProfileData> => {
    const { data } = await apiClient.put<ApiResponse<ProductProfileData>>(
      ENDPOINTS.onboarding.profile(),
      payload,
    )
    return data.data
  },

  upsertAddress: async (payload: ProductAddressPayload): Promise<ProductAddressData> => {
    const { data } = await apiClient.put<ApiResponse<ProductAddressData>>(
      ENDPOINTS.onboarding.address(),
      payload,
    )
    return data.data
  },

  searchAddress: async (
    payload: ProductAddressSearchPayload,
  ): Promise<ProductAddressSearchData> => {
    const { data } = await apiClient.post<ApiResponse<ProductAddressSearchData>>(
      ENDPOINTS.onboarding.addressSearch(),
      payload,
    )
    return data.data
  },

  getIdentificationRequirements: async (
    countryId: string,
  ): Promise<IdentificationRequirementsData> => {
    const { data } = await apiClient.get<ApiResponse<IdentificationRequirementsData>>(
      ENDPOINTS.onboarding.identificationRequirements(),
      { params: { country_id: countryId } },
    )
    return data.data
  },

  upsertCompliance: async (payload: ProductCompliancePayload): Promise<ProductComplianceData> => {
    const { data } = await apiClient.put<ApiResponse<ProductComplianceData>>(
      ENDPOINTS.onboarding.compliance(),
      payload,
    )
    return data.data
  },

  verifyAddress: async (
    payload: ProductAddressVerifyPayload,
  ): Promise<ProductAddressVerifyData> => {
    const { data } = await apiClient.post<ApiResponse<ProductAddressVerifyData>>(
      ENDPOINTS.onboarding.addressVerify(),
      payload,
    )
    return data.data
  },

  upsertBusiness: async (payload: ProductBusinessPayload): Promise<ProductBusinessData> => {
    const { data } = await apiClient.put<ApiResponse<ProductBusinessData>>(
      ENDPOINTS.onboarding.business(),
      payload,
    )
    return data.data
  },

  getOnboardingStatus: async (): Promise<ProductOnboardingStatusData> => {
    const { data } = await apiClient.get<ApiResponse<ProductOnboardingStatusData>>(
      ENDPOINTS.onboarding.status(),
    )
    return data.data
  },

  completeOnboarding: async (): Promise<ProductOnboardingCompleteData> => {
    const { data } = await apiClient.post<ApiResponse<ProductOnboardingCompleteData>>(
      ENDPOINTS.onboarding.complete(),
    )
    return data.data
  },
}

export { requests }
