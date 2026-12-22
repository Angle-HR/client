import type { Applicant } from './api'
import type { ApplicationListQuery } from './api-types'

/** What the candidates page's Filter is set to. Every filter that is on must match. */
interface CandidateFilters {
  /** Tag ids; a candidate with any of them matches. Empty for any tag or none. */
  tags: ReadonlyArray<string>
  followed: boolean
  /** Starred by the signed-in person. */
  starred: boolean
  /** Nobody on the team has opened the application yet: the rows marked New. */
  unopened: boolean
  /** Someone on the team has opened the application. The list doesn't say who (`opened`). */
  reviewed: boolean
  /** Nobody has: the same rows as `unopened`, named as the pair of Reviewed (the user's call, 22 Dec). */
  notReviewed: boolean
  /** Gave a website, LinkedIn, GitHub or X link. */
  withLinks: boolean
}

const NO_FILTERS: CandidateFilters = {
  tags: [],
  followed: false,
  starred: false,
  unopened: false,
  reviewed: false,
  notReviewed: false,
  withLinks: false,
}

/** How many filters are on, for the button. Several tags count once. */
function activeFilters(filters: CandidateFilters): number {
  return [
    filters.tags.length > 0,
    filters.followed,
    filters.starred,
    filters.unopened,
    filters.reviewed,
    filters.notReviewed,
    filters.withLinks,
  ].filter(Boolean).length
}

/**
 * Turns one of the on or off filters over. Reviewed can't be on together with
 * New applicants or Not reviewed, as nobody would match, so it takes their
 * place and they take its.
 */
function toggleFilter(
  filters: CandidateFilters,
  key: Exclude<keyof CandidateFilters, 'tags'>,
): CandidateFilters {
  const next = { ...filters, [key]: !filters[key] }
  if (!next[key]) return next
  if (key === 'reviewed') return { ...next, unopened: false, notReviewed: false }
  if (key === 'unopened' || key === 'notReviewed') return { ...next, reviewed: false }
  return next
}

/** The part the server filters. It takes one tag, so several are matched here instead. */
function filterQuery(
  filters: CandidateFilters,
): Pick<ApplicationListQuery, 'tag' | 'followed' | 'new'> {
  return {
    tag: filters.tags.length === 1 ? filters.tags[0] : undefined,
    followed: filters.followed,
    new: filters.unopened || filters.notReviewed,
  }
}

/**
 * Whether some of it has to be matched on the page: stars live in the browser
 * (lib/applications/starred), several tags are more than the server takes, and
 * it has no filter for links or for opened applications.
 * The page then loads every row, or matches further down would be missed.
 */
function filtersOnPage(filters: CandidateFilters): boolean {
  return filters.starred || filters.reviewed || filters.withLinks || filters.tags.length > 1
}

/** Whether a row passes the filters the server didn't apply. */
function passesOnPage(
  row: Applicant,
  filters: CandidateFilters,
  starred: ReadonlySet<string>,
): boolean {
  if (filters.starred && !starred.has(row.id)) return false
  if (filters.reviewed && row.isNew) return false
  if (filters.withLinks && row.links.length === 0) return false
  return filters.tags.length < 2 || row.tagIds.some((id) => filters.tags.includes(id))
}

export { NO_FILTERS, activeFilters, filterQuery, filtersOnPage, passesOnPage, toggleFilter }
export type { CandidateFilters }
