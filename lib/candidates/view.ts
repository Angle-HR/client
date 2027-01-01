import { fromShortId, toShortId } from '@/lib/short-id'

/**
 * What the Candidates page is showing: its tab, search, filters and sort. The
 * page's address holds all of it, so going back brings the same list back.
 */

type CandidateTab = 'active' | 'interview' | 'hired' | 'disqualified' | 'all'
type AppliedRange = 'today' | '7d' | '30d'
type CandidateListSort = 'newest' | 'oldest' | 'name'

/** The filters that are only on or off, as on a job's candidates page. */
type ListToggle = 'followed' | 'starred' | 'unopened' | 'reviewed' | 'notReviewed'

interface CandidateListFilters {
  /** Job ids. */
  jobs: string[]
  /** Stage names: every job has its own stages, so they are matched by name. */
  stages: string[]
  sources: string[]
  applied: AppliedRange | null
  /** Tag ids: any of them matches. */
  tags: string[]
  /** Those that are on. */
  only: ListToggle[]
}

interface CandidateListView extends CandidateListFilters {
  tab: CandidateTab
  q: string
  sort: CandidateListSort
}

const CANDIDATES_PATH = '/dashboard/candidates'

const TABS: ReadonlyArray<{ key: CandidateTab; label: string }> = [
  { key: 'active', label: 'In progress' },
  // The part of In progress that is in an interview stage.
  { key: 'interview', label: 'Interview' },
  { key: 'hired', label: 'Hired' },
  { key: 'disqualified', label: 'Disqualified' },
  { key: 'all', label: 'All' },
]
const RANGES: ReadonlyArray<{ value: AppliedRange; label: string; days: number }> = [
  { value: 'today', label: 'Today', days: 1 },
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
]
const SORTS: ReadonlyArray<{ value: CandidateListSort; label: string; icon: string }> = [
  { value: 'newest', label: 'Newest first', icon: 'bars-arrow-down-solid' },
  { value: 'oldest', label: 'Oldest first', icon: 'bars-arrow-up-solid' },
  { value: 'name', label: 'Name A–Z', icon: 'user-solid' },
]

const TOGGLE_KEYS: ReadonlyArray<ListToggle> = [
  'followed',
  'starred',
  'unopened',
  'reviewed',
  'notReviewed',
]

const NO_LIST_FILTERS: CandidateListFilters = {
  jobs: [],
  stages: [],
  sources: [],
  applied: null,
  tags: [],
  only: [],
}

const known = <T extends string>(options: ReadonlyArray<T>, value: string | null): T | undefined =>
  options.find((option) => option === value)

const each = (params: URLSearchParams, key: string): string[] => [
  ...new Set(params.getAll(key).filter(Boolean)),
]

/** Stage can only be filtered where a tab holds more than one. */
const hasStageFilter = (tab: CandidateTab): boolean => tab === 'active' || tab === 'all'

/** Reviewed can't be on with New applicants or Not reviewed: nobody would match. */
const withoutClash = (only: ListToggle[]): ListToggle[] =>
  only.includes('reviewed')
    ? only.filter((key) => key !== 'unopened' && key !== 'notReviewed')
    : only

/** Turns one of them over. Reviewed takes the place of the two it can't be on with, and they take its. */
function toggled(only: ReadonlyArray<ListToggle>, key: ListToggle): ListToggle[] {
  if (only.includes(key)) return only.filter((on) => on !== key)
  const kept =
    key === 'unopened' || key === 'notReviewed' ? only.filter((on) => on !== 'reviewed') : only
  return withoutClash(TOGGLE_KEYS.filter((on) => on === key || kept.includes(on)))
}

/** The view an address asks for. Anything it doesn't know is left out. */
function readView(query: string | URLSearchParams): CandidateListView {
  const params = new URLSearchParams(query)
  const tab =
    known(
      TABS.map(({ key }) => key),
      params.get('tab'),
    ) ?? 'active'
  return {
    tab,
    q: params.get('q')?.trim() ?? '',
    jobs: each(params, 'job').map(fromShortId),
    stages: hasStageFilter(tab) ? each(params, 'stage') : [],
    sources: each(params, 'source'),
    applied:
      known(
        RANGES.map(({ value }) => value),
        params.get('applied'),
      ) ?? null,
    tags: each(params, 'tag').map(fromShortId),
    only: withoutClash(TOGGLE_KEYS.filter((key) => params.getAll('only').includes(key))),
    sort:
      known(
        SORTS.map(({ value }) => value),
        params.get('sort'),
      ) ?? 'newest',
  }
}

/** The address's query for a view, '' for the page as it first opens. */
function viewQuery(view: CandidateListView): string {
  const params = new URLSearchParams()
  if (view.tab !== 'active') params.set('tab', view.tab)
  if (view.q) params.set('q', view.q)
  for (const id of view.jobs) params.append('job', toShortId(id))
  for (const stage of view.stages) params.append('stage', stage)
  for (const source of view.sources) params.append('source', source)
  if (view.applied) params.set('applied', view.applied)
  for (const id of view.tags) params.append('tag', toShortId(id))
  for (const key of view.only) params.append('only', key)
  if (view.sort !== 'newest') params.set('sort', view.sort)
  return params.toString()
}

const viewHref = (view: CandidateListView): string => {
  const query = viewQuery(view)
  return query ? `${CANDIDATES_PATH}?${query}` : CANDIDATES_PATH
}

/** Another tab: it has other stages, so Stage is cleared and the rest is kept. */
const withTab = (view: CandidateListView, tab: CandidateTab): CandidateListView => ({
  ...view,
  tab,
  stages: tab === view.tab ? view.stages : [],
})

const filterCount = (view: CandidateListFilters): number =>
  [view.jobs, view.stages, view.sources, view.tags].filter((values) => values.length > 0).length +
  (view.applied ? 1 : 0) +
  view.only.length

/** Whether a search or a filter could be hiding people. */
const isNarrowed = (view: CandidateListView): boolean => view.q !== '' || filterCount(view) > 0

/** The start of the first day in the range, in the person's own time zone. Today counts as a day. */
function appliedFrom(range: AppliedRange, now: Date): Date {
  const days = RANGES.find(({ value }) => value === range)?.days ?? 1
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1))
}

/** The most applications the server takes by id: past that, only the last starred are looked for. */
const MOST_STARRED = 100
/** No application has it: with nobody starred, the filter finds nobody. */
const NOBODY = '00000000-0000-0000-0000-000000000000'

/** What the server is asked. `starred` are the starred applications, which only the browser knows. */
function candidateListParams(
  view: CandidateListView,
  now: Date,
  cursor?: string,
  starred: ReadonlyArray<string> = [],
): URLSearchParams {
  const params = new URLSearchParams({ tab: view.tab, sort: view.sort })
  if (view.q) params.set('q', view.q)
  for (const id of view.jobs) params.append('job', id)
  for (const stage of view.stages) params.append('stage', stage)
  for (const source of view.sources) params.append('source', source)
  if (view.applied) params.set('applied_from', appliedFrom(view.applied, now).toISOString())
  for (const id of view.tags) params.append('tag', id)
  if (view.only.includes('followed')) params.set('followed', 'true')
  if (view.only.includes('reviewed')) params.set('opened', 'true')
  else if (view.only.includes('unopened') || view.only.includes('notReviewed'))
    params.set('opened', 'false')
  if (view.only.includes('starred'))
    for (const id of starred.length > 0 ? starred.slice(-MOST_STARRED) : [NOBODY])
      params.append('application', id)
  if (cursor) params.set('cursor', cursor)
  return params
}

/** "Today", "Yesterday" or "5 days ago", by the person's own calendar. '' when it isn't a date. */
function daysAgo(iso: string, now = new Date()): string {
  const then = new Date(iso)
  if (Number.isNaN(then.getTime())) return ''
  // Calendar days as UTC, so a day the clocks change still counts as one.
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const days = Math.max(0, Math.round((day(now) - day(then)) / 86_400_000))
  if (days === 0) return 'Today'
  return days === 1 ? 'Yesterday' : `${days} days ago`
}

/** The empty list's message: nobody yet, matches in another tab, no matches, or an empty tab. */
function emptyKind(
  view: CandidateListView,
  everyone: number | undefined,
  matchesInOtherTabs: boolean,
): 'none' | 'other-tabs' | 'no-matches' | 'empty-tab' {
  if (everyone === 0) return 'none'
  if (!isNarrowed(view)) return 'empty-tab'
  return matchesInOtherTabs && view.tab !== 'all' ? 'other-tabs' : 'no-matches'
}

export {
  CANDIDATES_PATH,
  NO_LIST_FILTERS,
  RANGES,
  SORTS,
  TABS,
  appliedFrom,
  candidateListParams,
  daysAgo,
  emptyKind,
  filterCount,
  hasStageFilter,
  isNarrowed,
  readView,
  toggled,
  viewHref,
  viewQuery,
  withTab,
}
export type {
  AppliedRange,
  CandidateListFilters,
  CandidateListSort,
  CandidateListView,
  CandidateTab,
  ListToggle,
}
