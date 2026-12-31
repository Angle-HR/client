/**
 * The recruiter side of applications (`/jobs/{id}/applications`), read from
 * the OpenAPI document on 2026-10-20. The document types `value`, `flags` and
 * `reasons` as integer arrays, which is how it renders raw JSON; they are
 * `unknown` here and read by the mappers.
 */

/** received | in_review | flagged | rejected | hired | withdrawn */
type ApiApplicationStatus = string

/** One row of the list. Rows carry no answers. */
interface ApiApplicationSummary {
  id?: string
  name?: string
  email?: string
  country?: string
  market?: string
  source?: string
  status?: ApiApplicationStatus
  flag_count?: number
  has_files?: boolean
  /** False until somebody opens the application. */
  opened?: boolean
  submitted_at?: string
  stage_id?: string
  followed?: boolean
  note_count?: number
  tag_ids?: string[]
  /** Who looks after them, longest there first. An older server leaves it out. */
  assignee_ids?: string[]
  /**
   * For the table's Experience, Company and Link columns (Figma
   * Table/Candidates-Item). Not sent by the API yet, only by the local mock;
   * the names are ours until the server picks its own.
   */
  experience?: string
  company?: string
  links?: Array<{ type?: string; url?: string }>
  /** Not in the API yet: where their latest offer is. */
  offer_status?: string
}

/** `GET /jobs/{id}/applications`: one page, newest first. `counts` are for the whole job. */
interface ApiApplicationPage {
  items?: ApiApplicationSummary[]
  counts?: Record<string, number>
  /** Applications per stage id, for the whole job. */
  stage_counts?: Record<string, number>
  next_cursor?: string
}

interface ApiApplicationAnswer {
  question_id?: string
  label?: string
  section?: string
  type?: string
  value?: unknown
  /** Set on a file answer: ask `.../files/{file_id}` for a link. */
  file_id?: string
}

interface ApiApplicationFile {
  id?: string
  question_id?: string
  filename?: string
  content_type?: string
  size_bytes?: number
}

interface ApiApplicationReview {
  status?: string
  decision?: string
  note?: string
  reasons?: unknown
  decided_at?: string
  opened_by_me?: boolean
}

/** A phone number, email or link the team added. `type` is a ContactKind. */
interface ApiContactInfo {
  id?: string
  type?: string
  value?: string
}

/** `GET /jobs/{id}/applications/{app_id}`. Opening an application is recorded. */
interface ApiApplicationDetail extends ApiApplicationSummary {
  job_id?: string
  answers?: ApiApplicationAnswer[]
  files?: ApiApplicationFile[]
  flags?: unknown
  review?: ApiApplicationReview
  can_decide?: boolean
  status_note?: string
  decided_at?: string
  consent_given_at?: string
  privacy_notice_version?: string
  form_version?: number
  retention_until?: string
  disqualify_reason?: string
  tags?: Array<{ id?: string; name?: string; color?: string }>
  /**
   * What the team added to the contact details. Not in the API yet, only in the
   * local mock (with `PUT .../contact-info`, the whole list): without it there's
   * nowhere to keep any, so Add more info doesn't show.
   */
  contact_info?: ApiContactInfo[]
  /**
   * Whether this person may change the candidate's name, email and phone, move
   * or copy them to another job, or delete them. Not in the API yet, only in the local
   * mock (with `PATCH .../applications/{id}`, `POST .../job`, `DELETE` and
   * their undos): without them the panel's menu has those rows disabled.
   */
  can_edit?: boolean
  can_change_job?: boolean
  can_delete?: boolean
  /**
   * Whether this person may forward its emails to teammates. Not in the API yet,
   * only in the local mock (with `POST .../emails/{id}/forward`): without it an
   * email has no Forward.
   */
  can_forward?: boolean
}

/** What the filters of the list take. `status` may be repeated. */
interface ApplicationListQuery {
  status?: string[]
  source?: string
  q?: string
  new?: boolean
  /** A stage id. */
  stage?: string
  /** A tag id. */
  tag?: string
  followed?: boolean
  limit?: number
}

/** `proceed` moves a flagged application to in_review; `reject` rejects it. */
type ApplicationDecision = 'proceed' | 'reject'

interface ApiApplicationResult {
  status?: string
  decided_at?: string
}

interface ApiFileLink {
  url?: string
  filename?: string
  expires_at?: string
}

export type {
  ApiApplicationAnswer,
  ApiApplicationDetail,
  ApiApplicationFile,
  ApiApplicationPage,
  ApiApplicationResult,
  ApiApplicationReview,
  ApiApplicationStatus,
  ApiApplicationSummary,
  ApiContactInfo,
  ApiFileLink,
  ApplicationDecision,
  ApplicationListQuery,
}
