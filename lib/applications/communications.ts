/**
 * Everything a recruiter sends or schedules for one candidate: emails and their
 * files, interviews, and offers, plus the company's templates for each.
 * Read from the OpenAPI document (`.../emails`, `.../interviews`, `.../offers`,
 * `/hiring/email-templates`, `/hiring/offer-templates`).
 */

import { EVENT_TYPES, defaultTitle, toAttendee, toProvider } from './events'
import { cleanSignature } from './signatures'

import type { ApiEventAttendee, EventAttendeeData, EventType, MeetingProvider } from './events'

/** scheduled | queued | sent | failed | cancelled */
type MessageStatus = string

interface ApiAttachment {
  id?: string
  filename?: string
  content_type?: string
  size?: number
}

interface Attachment {
  id: string
  filename: string
  contentType: string
  sizeBytes: number
}

interface ApiMessage {
  id?: string
  subject?: string
  body?: string
  status?: MessageStatus
  error?: string
  sender_id?: string
  template_id?: string
  scheduled_at?: string
  sent_at?: string
  created_at?: string
  attachments?: ApiAttachment[]
  /** Not in the API yet (lib/applications/signatures.ts). */
  signature_html?: string
  /** Not in the API yet (lib/applications/mailbox.ts). */
  cc?: string[]
  bcc?: string[]
}

interface Message {
  id: string
  subject: string
  body: string
  status: MessageStatus
  error: string
  senderId: string
  templateId: string
  scheduledAt: string
  sentAt: string
  createdAt: string
  attachments: Attachment[]
  /** Cleaned HTML; empty without one. */
  signatureHtml: string
  cc: string[]
  bcc: string[]
}

/** What is sent to write a message: the template is optional, the recipient is never sent. */
interface MessageBody {
  subject: string
  body: string
  template_id?: string
  /** An RFC 3339 time a minute to 90 days ahead; omitted to send now. */
  schedule_at?: string
  attachment_ids?: string[]
  /**
   * Not in the API yet: copies, only when they send from their own mailbox
   * (lib/applications/mailbox.ts). The mock API keeps them.
   */
  cc?: string[]
  bcc?: string[]
  /** Not in the API yet: the signature it ends with (lib/applications/signatures.ts). */
  signature_html?: string
}

interface ApiEmailTemplate {
  id?: string
  name?: string
  subject?: string
  body?: string
  updated_at?: string
  /** Not in the API yet (Figma's Save as template, 10670:732592): the mock keeps them. */
  stages?: string[]
  visibility?: string
  created_by?: string
}

/** Who can use a template: Figma's "Only me" and "Everyone on the team". */
type TemplateVisibility = 'me' | 'everyone'

interface EmailTemplate {
  id: string
  name: string
  subject: string
  body: string
  updatedAt: string
  /** Stage kinds it is for; `all` for every stage. Empty when the API sends none. */
  stages: string[]
  visibility: TemplateVisibility
  createdBy: string
}

/** What saves a template. */
interface EmailTemplateBody {
  name: string
  subject: string
  body: string
  stages?: string[]
  visibility?: TemplateVisibility
}

/** The words a message or template may use between double braces. */
const PLACEHOLDERS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'candidate_name', label: 'Candidate name' },
  { key: 'job_title', label: 'Job title' },
  { key: 'company', label: 'Company' },
  { key: 'sender_name', label: 'Your name' },
]

/** Offer letters may also use these. */
const OFFER_PLACEHOLDERS: ReadonlyArray<{ key: string; label: string }> = [
  ...PLACEHOLDERS,
  { key: 'start_date', label: 'Start date' },
  { key: 'compensation', label: 'Compensation' },
]

type InterviewKind = 'video' | 'phone' | 'onsite'

const INTERVIEW_KINDS: ReadonlyArray<{ key: InterviewKind; label: string; hint: string }> = [
  { key: 'video', label: 'Video call', hint: 'Meeting link (https://…)' },
  { key: 'phone', label: 'Phone call', hint: '' },
  { key: 'onsite', label: 'On site', hint: 'Address' },
]

interface ApiInterview {
  id?: string
  job_id?: string
  application_id?: string
  candidate_name?: string
  job_title?: string
  job_code?: string
  kind?: string
  location?: string
  notes?: string
  starts_at?: string
  ends_at?: string
  duration_minutes?: number
  timezone?: string
  interviewer_ids?: string[]
  status?: string
  created_by?: string
  /** Not in the API yet, from here down: the mock keeps them (events.ts). */
  title?: string
  type?: string
  provider?: string
  attendees?: ApiEventAttendee[]
}

interface Interview {
  id: string
  jobId: string
  applicationId: string
  candidateName: string
  jobTitle: string
  kind: InterviewKind
  location: string
  notes: string
  startsAt: string
  endsAt: string
  durationMinutes: number
  timezone: string
  interviewerIds: string[]
  /** scheduled | completed | cancelled */
  status: string
  /** Its own title, or one worked out from its kind where the API has none. */
  title: string
  type: EventType
  provider: MeetingProvider
  /** Empty where the API doesn't send them; the interviewers are then `interviewerIds`. */
  attendees: EventAttendeeData[]
}

/** What schedules or reschedules an interview. */
interface InterviewBody {
  starts_at: string
  timezone: string
  duration_minutes: number
  kind: InterviewKind
  location?: string
  notes?: string
  interviewer_ids?: string[]
  /** Email the candidate a calendar invite. */
  invite?: boolean
  invite_note?: string
  /** Not in the API yet, from here down: the mock keeps them (events.ts). */
  title?: string
  type?: EventType
  provider?: MeetingProvider
  /** People outside the company, by email. */
  guest_emails?: string[]
}

interface ApiOffer {
  id?: string
  application_id?: string
  title?: string
  body?: string
  compensation?: string
  start_date?: string
  expires_at?: string
  status?: string
  sent_at?: string
  viewed_at?: string
  signed_at?: string
  signed_name?: string
  declined_at?: string
  decline_reason?: string
  has_document?: boolean
  created_at?: string
}

interface Offer {
  id: string
  title: string
  body: string
  compensation: string
  startDate: string
  expiresAt: string
  /** draft | sent | viewed | signed | declined | expired | withdrawn */
  status: string
  sentAt: string
  viewedAt: string
  signedAt: string
  signedName: string
  declinedAt: string
  declineReason: string
  hasDocument: boolean
  createdAt: string
}

interface OfferBody {
  title: string
  body: string
  compensation?: string
  start_date?: string
  template_id?: string
  expires_in_days?: number
  /** Send at once instead of saving a draft. */
  send?: boolean
}

interface ApiOfferTemplate {
  id?: string
  name?: string
  body?: string
  /** Made from an uploaded file. Not in the API yet. */
  file?: { filename?: string } | null
  updated_at?: string
}

interface OfferTemplate {
  id: string
  name: string
  body: string
  /** A file has no words to edit here. */
  isFile: boolean
  updatedAt: string
}

interface ApiOfferEvent {
  id?: number
  type?: string
  actor_id?: string
  created_at?: string
  ip?: string
  user_agent?: string
}

interface OfferEvent {
  id: number
  type: string
  at: string
  ip: string
  userAgent: string
}

const OFFER_EVENT_LABELS: Record<string, string> = {
  created: 'Offer created',
  sent: 'Offer sent',
  viewed: 'Candidate opened the offer',
  signed: 'Candidate signed',
  declined: 'Candidate declined',
  withdrawn: 'Offer withdrawn',
  expired: 'Offer expired',
}

function toAttachment(row: ApiAttachment): Attachment {
  return {
    id: row.id ?? '',
    filename: row.filename ?? 'File',
    contentType: row.content_type ?? '',
    sizeBytes: row.size ?? 0,
  }
}

function toMessage(row: ApiMessage): Message {
  return {
    id: row.id ?? '',
    subject: row.subject ?? '',
    body: row.body ?? '',
    status: row.status ?? '',
    error: row.error ?? '',
    senderId: row.sender_id ?? '',
    templateId: row.template_id ?? '',
    scheduledAt: row.scheduled_at ?? '',
    sentAt: row.sent_at ?? '',
    createdAt: row.created_at ?? '',
    attachments: (row.attachments ?? []).map(toAttachment),
    signatureHtml: row.signature_html ? cleanSignature(row.signature_html) : '',
    cc: row.cc ?? [],
    bcc: row.bcc ?? [],
  }
}

/** What writes a scheduled email again as it is, but for its files: those stay with the first one. */
function bodyOf(message: Message): MessageBody {
  return {
    subject: message.subject,
    body: message.body,
    template_id: message.templateId || undefined,
    schedule_at: message.scheduledAt,
    signature_html: message.signatureHtml || undefined,
    cc: message.cc.length ? message.cc : undefined,
    bcc: message.bcc.length ? message.bcc : undefined,
  }
}

function toEmailTemplate(row: ApiEmailTemplate): EmailTemplate {
  return {
    id: row.id ?? '',
    name: row.name ?? '',
    subject: row.subject ?? '',
    body: row.body ?? '',
    updatedAt: row.updated_at ?? '',
    stages: row.stages ?? [],
    visibility: row.visibility === 'me' ? 'me' : 'everyone',
    createdBy: row.created_by ?? '',
  }
}

function toInterview(row: ApiInterview): Interview {
  const kind = (['video', 'phone', 'onsite'] as const).find((item) => item === row.kind) ?? 'video'
  const type =
    EVENT_TYPES.find((item) => item.key === row.type)?.key ??
    (kind === 'phone' ? 'phone' : 'interview')
  return {
    id: row.id ?? '',
    jobId: row.job_id ?? '',
    applicationId: row.application_id ?? '',
    candidateName: row.candidate_name ?? '',
    jobTitle: row.job_title ?? '',
    kind,
    location: row.location ?? '',
    notes: row.notes ?? '',
    startsAt: row.starts_at ?? '',
    endsAt: row.ends_at ?? '',
    durationMinutes: row.duration_minutes ?? 0,
    timezone: row.timezone ?? '',
    interviewerIds: row.interviewer_ids ?? [],
    status: row.status ?? '',
    title: row.title || defaultTitle(type, row.candidate_name || 'the candidate'),
    type,
    provider: toProvider(row.provider || (row.location ? 'custom' : undefined)),
    attendees: (row.attendees ?? []).map(toAttendee),
  }
}

function toOffer(row: ApiOffer): Offer {
  return {
    id: row.id ?? '',
    title: row.title ?? '',
    body: row.body ?? '',
    compensation: row.compensation ?? '',
    startDate: row.start_date ?? '',
    expiresAt: row.expires_at ?? '',
    status: row.status ?? '',
    sentAt: row.sent_at ?? '',
    viewedAt: row.viewed_at ?? '',
    signedAt: row.signed_at ?? '',
    signedName: row.signed_name ?? '',
    declinedAt: row.declined_at ?? '',
    declineReason: row.decline_reason ?? '',
    hasDocument: row.has_document ?? false,
    createdAt: row.created_at ?? '',
  }
}

function toOfferTemplate(row: ApiOfferTemplate): OfferTemplate {
  return {
    id: row.id ?? '',
    name: row.name ?? '',
    body: row.body ?? '',
    isFile: Boolean(row.file),
    updatedAt: row.updated_at ?? '',
  }
}

function toOfferEvent(row: ApiOfferEvent): OfferEvent {
  return {
    id: row.id ?? 0,
    type: row.type ?? '',
    at: row.created_at ?? '',
    ip: row.ip ?? '',
    userAgent: row.user_agent ?? '',
  }
}

/** An offer a person can still act on: sent, or a draft to finish. */
function isLiveOffer(offer: Offer): boolean {
  return offer.status === 'draft' || offer.status === 'sent' || offer.status === 'viewed'
}

/** How a message is shown: where it stands for the candidate. */
/**
 * Figma's delivery errors (10670:731722): "we just show the reason", as a
 * label. The API sends the provider's own words, so they are matched loosely;
 * anything else stays "Could not be sent".
 */
const DELIVERY_ERRORS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /domain|typo|dns|\bmx\b/i, label: 'Email domain not found' },
  { pattern: /block|spam|reject/i, label: 'Blocked by recipient' },
  {
    pattern: /disabled|closed|inactive|no longer|deactivat|suspend/i,
    label: 'Inbox no longer active',
  },
  { pattern: /address|exist|invalid|unknown user|no such/i, label: 'Invalid email address' },
]

function deliveryError(error: string | undefined): string | undefined {
  if (!error) return undefined
  return DELIVERY_ERRORS.find((item) => item.pattern.test(error))?.label
}

function messageState(message: Message): { label: string; tone: 'ok' | 'wait' | 'bad' | 'off' } {
  switch (message.status) {
    case 'sent':
      return { label: 'Sent', tone: 'ok' }
    case 'queued':
      return { label: 'Sending', tone: 'wait' }
    case 'scheduled':
      return { label: 'Scheduled', tone: 'wait' }
    case 'failed':
      return { label: deliveryError(message.error) ?? 'Could not be sent', tone: 'bad' }
    case 'cancelled':
      return { label: 'Cancelled', tone: 'off' }
    default:
      return { label: message.status, tone: 'off' }
  }
}

/** Fills `{{placeholders}}` the way the preview shows them, leaving unknown ones as typed. */
function fillPlaceholders(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (whole, key: string) => values[key] ?? whole)
}

function offerEventLabel(event: OfferEvent): string {
  return OFFER_EVENT_LABELS[event.type] ?? event.type
}

/** "Re: " in front of a subject once, however many replies deep. */
function replySubject(subject: string): string {
  return `Re: ${threadSubject(subject)}`
}

/** A subject without its "Re:" and "Fwd:" prefixes. */
function threadSubject(subject: string): string {
  return subject.replace(/^\s*((re|fwd?)\s*:\s*)+/i, '').trim()
}

/** One subject's emails, oldest first, as the Emails tab lists them (Figma 10670:730968). */
interface EmailThread {
  key: string
  subject: string
  messages: Message[]
  /** When the newest one was sent, scheduled or written, in ms. */
  latest: number
}

function messageTime(message: Message): number {
  const at = Date.parse(message.sentAt || message.scheduledAt || message.createdAt)
  return Number.isNaN(at) ? 0 : at
}

/** Emails grouped by subject, newest thread first. */
function emailThreads(messages: readonly Message[]): EmailThread[] {
  const threads = new Map<string, EmailThread>()
  for (const message of messages) {
    const subject = threadSubject(message.subject)
    const key = subject.toLowerCase()
    const thread = threads.get(key) ?? { key, subject, messages: [], latest: 0 }
    thread.messages.push(message)
    thread.latest = Math.max(thread.latest, messageTime(message))
    threads.set(key, thread)
  }
  return [...threads.values()]
    .map((thread) => ({
      ...thread,
      messages: [...thread.messages].sort((a, b) => messageTime(a) - messageTime(b)),
    }))
    .sort((a, b) => b.latest - a.latest)
}

/**
 * Which of Figma's file images an attachment gets. Figma has none for plain
 * text, so a .txt file shows Word's.
 */
function attachmentFormat(
  file: Pick<Attachment, 'filename' | 'contentType'>,
): 'image' | 'pdf' | 'word' {
  const name = file.filename.toLowerCase()
  if (file.contentType.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/.test(name)) return 'image'
  if (file.contentType === 'application/pdf' || name.endsWith('.pdf')) return 'pdf'
  return 'word'
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Types the server takes as an attachment, and the most it takes. */
const ATTACHMENT_ACCEPT = '.pdf,.docx,.png,.jpg,.jpeg,.txt'
const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024
const MAX_ATTACHMENTS_PER_MESSAGE = 3

export {
  bodyOf,
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_BYTES,
  INTERVIEW_KINDS,
  MAX_ATTACHMENTS_PER_MESSAGE,
  OFFER_PLACEHOLDERS,
  PLACEHOLDERS,
  attachmentFormat,
  deliveryError,
  emailThreads,
  fillPlaceholders,
  formatFileSize,
  isLiveOffer,
  messageState,
  offerEventLabel,
  replySubject,
  threadSubject,
  toAttachment,
  toEmailTemplate,
  toInterview,
  toMessage,
  toOffer,
  toOfferEvent,
  toOfferTemplate,
}
export type {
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
  TemplateVisibility,
  EmailThread,
  Interview,
  InterviewBody,
  InterviewKind,
  Message,
  MessageBody,
  MessageStatus,
  Offer,
  OfferBody,
  OfferEvent,
  OfferTemplate,
}
