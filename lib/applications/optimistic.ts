import type { Applicant } from './api'
import type { InfiniteData } from '@tanstack/react-query'

/** One page of a job's applications, as `requests.getApplications` returns it. */
interface ApplicantPage {
  items: Applicant[]
  counts: Record<string, number>
  stageCounts: Record<string, number>
  nextCursor?: string
}

type ApplicantPages = InfiniteData<ApplicantPage, string | undefined>

/** The filters of a cached list: its key's params, as `applicationListParams` builds them. */
interface ListFilters {
  stage?: string
  tag?: string
  followed?: boolean
  q?: string
  status?: string
  source?: string
  new?: boolean
}

/** Filters a row can't be checked against here: only the server knows if it matches. */
const SERVER_ONLY: ReadonlyArray<keyof ListFilters> = ['q', 'status', 'source', 'new']

/** Whether a row belongs in a list with these filters, as far as its stage, tags and Follow go. */
function fitsList(row: Applicant, filters: ListFilters): boolean {
  if (filters.stage && row.stageId !== filters.stage) return false
  if (filters.tag && !row.tagIds.includes(filters.tag)) return false
  if (filters.followed && !row.followed) return false
  return true
}

/**
 * One cached list after an application changed: its row replaced, dropped
 * when it no longer fits the list's filters, or added to the first page when
 * it now does (the page sorts its rows itself). A row is only added where
 * every filter can be checked here; the lists reload after anyway.
 */
function changeInList(data: ApplicantPages, filters: ListFilters, row: Applicant): ApplicantPages {
  const listed = data.pages.some((page) => page.items.some((item) => item.id === row.id))
  const fits = fitsList(row, filters)
  const checkable = SERVER_ONLY.every((key) => filters[key] === undefined)
  if (!listed && (!fits || !checkable)) return data
  return {
    ...data,
    pages: data.pages.map((page, index) => {
      if (listed) {
        const items = fits
          ? page.items.map((item) => (item.id === row.id ? row : item))
          : page.items.filter((item) => item.id !== row.id)
        return { ...page, items }
      }
      return index === 0 ? { ...page, items: [row, ...page.items] } : page
    }),
  }
}

/** Stage counts after one application moved: one fewer in `from`, one more in `to`. */
function shiftStageCount(
  counts: Record<string, number>,
  from: string,
  to: string,
): Record<string, number> {
  if (from === to) return counts
  return {
    ...counts,
    [from]: Math.max((counts[from] ?? 0) - 1, 0),
    [to]: (counts[to] ?? 0) + 1,
  }
}

export { changeInList, fitsList, shiftStageCount }
export type { ApplicantPage, ApplicantPages, ListFilters }
