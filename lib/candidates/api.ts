import { marketName } from '@/lib/markets'

import type { StageChipKind } from '@/lib/applications/stages'

/** GET /hiring/candidates, as the server sends it. */
interface ApiCandidate {
  name: string
  email: string
  /** ISO 3166-1 alpha-2, as given in the application shown. */
  country?: string
  application_id: string
  job_id: string
  job_code?: string
  job_title: string
  stage: string
  stage_kind: string
  submitted_at: string
  other_applications: number
  /** The jobs those are for, by title. */
  other_jobs?: string[] | null
  /** Someone on the team has opened the application shown. */
  opened?: boolean
  /** The signed-in person follows it. */
  followed?: boolean
  /** They may move, email and disqualify that job's candidates. */
  can_decide?: boolean
}

/** GET /jobs/{id}/applications/{appId}/others, one of them. */
interface ApiPersonApplication {
  application_id: string
  job_id: string
  job_title: string
  stage: string
  stage_kind: string
}

/** One of a person's applications. */
interface PersonApplication {
  applicationId: string
  jobId: string
  jobTitle: string
  stage: { name: string; kind: StageChipKind } | null
}

interface ApiCandidateCounts {
  active: number
  /** Counted in `active` too. */
  interview: number
  hired: number
  disqualified: number
  all: number
}

interface ApiCandidatePage {
  items: ApiCandidate[] | null
  next_cursor?: string
  /** With the first page only, as the options are. */
  counts?: ApiCandidateCounts
  options?: {
    jobs: Array<{ id: string; code?: string; title: string }> | null
    stages: Array<{ name: string; kind: string }> | null
    sources: string[] | null
  }
  matches_in_other_tabs: boolean
}

/** One person, on the application their row shows. */
interface CandidateRow {
  /** The application the row shows, and the row's own key. */
  applicationId: string
  jobId: string
  name: string
  email: string
  jobTitle: string
  stage: { name: string; kind: StageChipKind } | null
  submittedAt: string
  /** The country's name, '' when it isn't known. All the application form asks for. */
  location: string
  otherApplications: number
  /** The titles of the jobs those are for, each once. */
  otherJobs: string[]
  /** Nobody on the team has opened the application yet. */
  isNew: boolean
  followed: boolean
  canDecide: boolean
}

interface CandidateOptions {
  jobs: Array<{ id: string; title: string }>
  stages: Array<{ name: string; kind: StageChipKind; active: boolean }>
  sources: string[]
}

interface CandidatePage {
  items: CandidateRow[]
  nextCursor?: string
  counts?: ApiCandidateCounts
  options?: CandidateOptions
  matchesInOtherTabs: boolean
}

const KINDS: ReadonlySet<string> = new Set([
  'applied',
  'shortlisted',
  'interview',
  'offer',
  'hired',
  'disqualified',
  'custom',
])

/** Someone who withdrew has no stage of their own: they sit with the disqualified, by name "Withdrawn". */
function chipKind(kind: string): StageChipKind {
  if (kind === 'withdrawn') return 'disqualified'
  return KINDS.has(kind) ? (kind as StageChipKind) : 'custom'
}

const CLOSED: ReadonlySet<string> = new Set(['hired', 'disqualified', 'withdrawn'])

function toCandidateRow(row: ApiCandidate): CandidateRow {
  return {
    applicationId: row.application_id,
    jobId: row.job_id,
    name: row.name.trim() || row.email,
    email: row.email,
    jobTitle: row.job_title.trim(),
    stage: row.stage ? { name: row.stage, kind: chipKind(row.stage_kind) } : null,
    submittedAt: row.submitted_at,
    location: row.country ? marketName(row.country) : '',
    otherApplications: row.other_applications,
    otherJobs: (row.other_jobs ?? []).map((title) => title.trim() || 'Untitled job'),
    isNew: row.opened === false,
    followed: row.followed ?? false,
    // A server that doesn't say refuses what they may not do.
    canDecide: row.can_decide ?? true,
  }
}

/** The loaded pages' people, one row each: applying again meanwhile can move someone between pages. */
function peopleOf(pages: ReadonlyArray<CandidatePage> = []): CandidateRow[] {
  const seen = new Set<string>()
  return pages
    .flatMap((page) => page.items)
    .filter((row) => !seen.has(row.applicationId) && seen.add(row.applicationId))
}

function toPersonApplication(row: ApiPersonApplication): PersonApplication {
  return {
    applicationId: row.application_id,
    jobId: row.job_id,
    jobTitle: row.job_title.trim() || 'Untitled job',
    stage: row.stage ? { name: row.stage, kind: chipKind(row.stage_kind) } : null,
  }
}

function toCandidatePage(page: ApiCandidatePage): CandidatePage {
  const { options } = page
  return {
    items: (page.items ?? []).map(toCandidateRow),
    nextCursor: page.next_cursor || undefined,
    counts: page.counts,
    options: options && {
      jobs: (options.jobs ?? []).map((job) => ({
        id: job.id,
        title: job.title.trim() || 'Untitled job',
      })),
      stages: (options.stages ?? []).map((stage) => ({
        name: stage.name,
        kind: chipKind(stage.kind),
        active: !CLOSED.has(stage.kind),
      })),
      sources: options.sources ?? [],
    },
    matchesInOtherTabs: page.matches_in_other_tabs,
  }
}

export { peopleOf, toCandidatePage, toPersonApplication }
export type {
  ApiCandidatePage,
  ApiPersonApplication,
  CandidateOptions,
  CandidatePage,
  CandidateRow,
  PersonApplication,
}
