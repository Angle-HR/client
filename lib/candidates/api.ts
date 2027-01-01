import type { StageChipKind } from '@/lib/applications/stages'

/** GET /hiring/candidates, as the server sends it. */
interface ApiCandidate {
  name: string
  email: string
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
}

interface ApiCandidateCounts {
  active: number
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
  jobTitle: string
  stage: { name: string; kind: StageChipKind } | null
  submittedAt: string
  otherApplications: number
  /** The titles of the jobs those are for, each once. */
  otherJobs: string[]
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
    jobTitle: row.job_title.trim(),
    stage: row.stage ? { name: row.stage, kind: chipKind(row.stage_kind) } : null,
    submittedAt: row.submitted_at,
    otherApplications: row.other_applications,
    otherJobs: (row.other_jobs ?? []).map((title) => title.trim() || 'Untitled job'),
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

export { toCandidatePage }
export type { ApiCandidatePage, CandidateOptions, CandidatePage, CandidateRow }
