import { toContactInfo, type ContactInfo } from './contact-info'
import { toTag, type Tag } from './pipeline'

import type {
  ApiApplicationAnswer,
  ApiApplicationDetail,
  ApiApplicationFile,
  ApiApplicationSummary,
  ApplicationListQuery,
} from './api-types'

type ApplicationStatus = 'received' | 'in_review' | 'flagged' | 'rejected' | 'hired' | 'withdrawn'

/** Tab order, and the label each status shows under. */
const APPLICATION_STATUSES: ReadonlyArray<{ key: ApplicationStatus; label: string }> = [
  { key: 'received', label: 'Received' },
  { key: 'in_review', label: 'In review' },
  { key: 'flagged', label: 'Flagged' },
  { key: 'hired', label: 'Hired' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'withdrawn', label: 'Withdrawn' },
]

/** The next statuses `POST .../status` accepts. Flagged ones are decided through their review. */
const STATUS_TARGETS: Record<ApplicationStatus, ApplicationStatus[]> = {
  received: ['in_review', 'withdrawn'],
  in_review: ['rejected', 'hired', 'withdrawn'],
  flagged: [],
  rejected: [],
  hired: [],
  withdrawn: [],
}

interface Applicant {
  id: string
  name: string
  email: string
  country: string
  source: string
  status: ApplicationStatus
  flagCount: number
  hasFiles: boolean
  isNew: boolean
  submittedAt: string
  stageId: string
  followed: boolean
  noteCount: number
  tagIds: string[]
  /** Who looks after them, longest there first. Undefined on a server that can't keep them. */
  assigneeIds?: string[]
  /** As the candidate put it, e.g. "4 yrs". Empty when unknown. */
  experience: string
  company: string
  links: ApplicantLink[]
  /** Not in the API yet: where their latest offer is (draft, sent, …). Empty without one. */
  offerStatus?: string
}

type ApplicantLinkKind = 'website' | 'linkedin' | 'github' | 'x'

interface ApplicantLink {
  kind: ApplicantLinkKind
  url: string
}

const LINK_KINDS: ReadonlyArray<ApplicantLinkKind> = ['website', 'linkedin', 'github', 'x']

/** Links with a web address only; a type the app doesn't know counts as a website. */
function toLinks(links: ApiApplicationSummary['links']): ApplicantLink[] {
  return (links ?? []).flatMap((link) => {
    const url = link.url?.trim() ?? ''
    if (!/^https?:\/\//i.test(url)) return []
    const type = link.type === 'twitter' ? 'x' : link.type
    const kind = LINK_KINDS.find((known) => known === type) ?? 'website'
    return [{ kind, url }]
  })
}

interface ApplicantAnswer {
  questionId: string
  label: string
  section: string
  /** The form's question type, e.g. phone_number or short_text. */
  type: string
  /** The answer as text. Empty for a file, which shows its link instead. */
  text: string
  fileId?: string
}

/** A file the candidate uploaded. Its link is asked for when it is opened. */
interface ApplicantFile {
  id: string
  questionId: string
  filename: string
  contentType: string
  sizeBytes: number
}

/** What an edit of a candidate changes. `phone` is empty when there's none. */
interface CandidateFields {
  name: string
  email: string
  phone: string
}

interface ApplicantDetail extends Applicant {
  answers: ApplicantAnswer[]
  files: ApplicantFile[]
  canDecide: boolean
  statusNote: string
  decidedAt: string
  consentGivenAt: string
  retentionUntil: string
  reviewNote: string
  /** The code of the reason it was disqualified for. */
  disqualifyReason: string
  tags: Tag[]
  /** What the team added to the contact details; null when the server can't keep any. */
  contactInfo: ContactInfo[] | null
  /** Not in the API yet, down to canDelete: false until the server can do each. */
  canEdit: boolean
  canChangeJob: boolean
  canDelete: boolean
  canForward: boolean
}

function toStatus(status: string | undefined): ApplicationStatus {
  return APPLICATION_STATUSES.some((item) => item.key === status)
    ? (status as ApplicationStatus)
    : 'received'
}

function toApplicant(row: ApiApplicationSummary): Applicant {
  return {
    id: row.id ?? '',
    name: row.name ?? '',
    email: row.email ?? '',
    country: row.country ?? '',
    source: row.source ?? 'direct',
    status: toStatus(row.status),
    flagCount: row.flag_count ?? 0,
    hasFiles: row.has_files ?? false,
    isNew: row.opened === false,
    submittedAt: row.submitted_at ?? '',
    stageId: row.stage_id ?? '',
    followed: row.followed ?? false,
    noteCount: row.note_count ?? 0,
    tagIds: row.tag_ids ?? [],
    assigneeIds: row.assignee_ids,
    experience: row.experience?.trim() ?? '',
    company: row.company?.trim() ?? '',
    links: toLinks(row.links),
    offerStatus: row.offer_status || undefined,
  }
}

/** An answer's value as text: strings and numbers as they are, lists joined, anything else as JSON. */
function answerText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(answerText).filter(Boolean).join(', ')
  return JSON.stringify(value)
}

function toAnswer(answer: ApiApplicationAnswer): ApplicantAnswer {
  return {
    questionId: answer.question_id ?? '',
    label: answer.label ?? '',
    section: answer.section ?? '',
    type: answer.type ?? '',
    text: answer.file_id ? '' : answerText(answer.value),
    fileId: answer.file_id || undefined,
  }
}

function toFile(file: ApiApplicationFile): ApplicantFile {
  return {
    id: file.id ?? '',
    questionId: file.question_id ?? '',
    filename: file.filename ?? 'File',
    contentType: file.content_type ?? '',
    sizeBytes: file.size_bytes ?? 0,
  }
}

function toApplicantDetail(row: ApiApplicationDetail): ApplicantDetail {
  return {
    ...toApplicant(row),
    answers: (row.answers ?? []).map(toAnswer),
    files: (row.files ?? []).map(toFile),
    canDecide: row.can_decide ?? false,
    statusNote: row.status_note ?? '',
    decidedAt: row.decided_at ?? '',
    consentGivenAt: row.consent_given_at ?? '',
    retentionUntil: row.retention_until ?? '',
    reviewNote: row.review?.note ?? '',
    disqualifyReason: row.disqualify_reason ?? '',
    tags: (row.tags ?? []).map(toTag),
    contactInfo: toContactInfo(row.contact_info),
    canEdit: row.can_edit ?? false,
    canChangeJob: row.can_change_job ?? false,
    canForward: row.can_forward ?? false,
    canDelete: row.can_delete ?? false,
  }
}

/** The query string the list takes: `status` is sent comma separated. */
function applicationListParams(
  query: ApplicationListQuery,
  cursor?: string,
): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {}
  if (query.status?.length) params.status = query.status.join(',')
  if (query.source) params.source = query.source
  if (query.q?.trim()) params.q = query.q.trim()
  if (query.new) params.new = true
  if (query.stage) params.stage = query.stage
  if (query.tag) params.tag = query.tag
  if (query.followed) params.followed = true
  if (query.limit) params.limit = query.limit
  if (cursor) params.cursor = cursor
  return params
}

/** Someone whose row isn't loaded, for their menu. */
const NO_APPLICANT: Applicant = {
  id: '',
  name: '',
  email: '',
  country: '',
  source: '',
  status: 'received',
  flagCount: 0,
  hasFiles: false,
  isNew: false,
  submittedAt: '',
  stageId: '',
  followed: false,
  noteCount: 0,
  tagIds: [],
  experience: '',
  company: '',
  links: [],
}

export {
  APPLICATION_STATUSES,
  NO_APPLICANT,
  STATUS_TARGETS,
  applicationListParams,
  answerText,
  toApplicant,
  toApplicantDetail,
  toLinks,
  toStatus,
}
export type {
  Applicant,
  CandidateFields,
  ApplicantAnswer,
  ApplicantDetail,
  ApplicantFile,
  ApplicantLink,
  ApplicantLinkKind,
  ApplicationStatus,
}
