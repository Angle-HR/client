import type { Applicant } from './api'
import type { PipelineStage } from './pipeline'

type CandidateSortField = 'date' | 'experience' | 'stage'
type CandidateSortDirection = 'asc' | 'desc'

interface CandidateSort {
  field: CandidateSortField
  direction: CandidateSortDirection
}

/** Newest first, the order the server sends. */
const DEFAULT_SORT: CandidateSort = { field: 'date', direction: 'desc' }

/**
 * The way round each field starts when it's picked: the newest, the most
 * experienced, and the pipeline from its first stage.
 */
const FIRST_DIRECTION: Record<CandidateSortField, CandidateSortDirection> = {
  date: 'desc',
  experience: 'desc',
  stage: 'asc',
}

/**
 * Years in an experience as it was written ("4 yrs", "2 years 6 months",
 * "10+"). A range counts from its lower end. Null when it has no number.
 */
function experienceYears(text: string): number | null {
  const months = /(\d+(?:\.\d+)?)\s*\+?\s*mo/i.exec(text)
  const years = /(\d+(?:\.\d+)?)/.exec(months ? text.replace(months[0], '') : text)
  if (!months && !years) return null
  return Number(years?.[1] ?? 0) + Number(months?.[1] ?? 0) / 12
}

/**
 * Whether the page has to do the sorting. The server only sends newest first,
 * a page at a time, so any other order needs every row loaded.
 */
function sortsOnPage(sort: CandidateSort): boolean {
  return sort.field !== 'date' || sort.direction !== 'desc'
}

/**
 * The rows in order. Equal ones run newest first, and a row with nothing to
 * sort by (no experience given, a stage since removed) comes last either way.
 */
function sortApplicants(
  rows: ReadonlyArray<Applicant>,
  sort: CandidateSort,
  stages: ReadonlyArray<PipelineStage>,
): Applicant[] {
  const sign = sort.direction === 'asc' ? 1 : -1
  const newestFirst = (a: Applicant, b: Applicant): number =>
    b.submittedAt.localeCompare(a.submittedAt)
  if (sort.field === 'date') return [...rows].sort((a, b) => -sign * newestFirst(a, b))

  const places = new Map(stages.map((stage, index) => [stage.id, index]))
  const valueOf = (row: Applicant): number | null =>
    sort.field === 'stage' ? (places.get(row.stageId) ?? null) : experienceYears(row.experience)
  return rows
    .map((row) => ({ row, value: valueOf(row) }))
    .sort((a, b) => {
      if (a.value === b.value) return newestFirst(a.row, b.row)
      if (a.value === null) return 1
      if (b.value === null) return -1
      return sign * (a.value - b.value)
    })
    .map(({ row }) => row)
}

export { DEFAULT_SORT, FIRST_DIRECTION, experienceYears, sortApplicants, sortsOnPage }
export type { CandidateSort, CandidateSortDirection, CandidateSortField }
