'use client'

import { useIsMutating, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import {
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { ApplicationsView, type ListMenu } from '@/components/applications/applications-view'
import { CandidateRowMenu } from '@/components/applications/candidate-row-menu'
import {
  CandidatesFilter,
  CandidatesFilterChips,
  CandidatesSort,
} from '@/components/candidates/list-filters'
import { PeopleTable } from '@/components/candidates/people-table'
import { useListWalk } from '@/components/candidates/use-list-walk'
import { useSelection } from '@/components/candidates/use-selection'
import { DashboardErrorState } from '@/components/dashboard/dashboard-states'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { ListMessage } from '@/components/dashboard/no-matches'
import { JobToast, type JobToastState } from '@/components/jobs/job-toast'
import { JobsLoading } from '@/components/jobs/jobs-loading'
import { Button, Tabs, TextInput } from '@/components/ui'
import { isUnauthorized } from '@/lib/api-error'
import { NO_APPLICANT } from '@/lib/applications/api'
import { useStarred } from '@/lib/applications/starred'
import { peopleOf } from '@/lib/candidates/api'
import {
  candidatesHref,
  isContractPath,
  isOneBack,
  readOpened,
  type ApplicationRef,
} from '@/lib/candidates/links'
import { keepListPosition, readListPosition } from '@/lib/candidates/list-position'
import {
  CANDIDATES_PATH,
  NO_LIST_FILTERS,
  TABS,
  emptyKind,
  readView,
  viewHref,
  viewQuery,
  withTab,
  type CandidateListView,
} from '@/lib/candidates/view'
import { apiMessage } from '@/lib/jobs/api'
import { useCandidates, useHiringMe, useTags } from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { useSettledValue } from '@/lib/use-settled-value'

import type { CandidateRow } from '@/lib/candidates/api'

const EMPTY_TAB = {
  active: 'No candidates in progress',
  interview: 'No candidates in interviews',
  hired: 'No hired candidates',
  disqualified: 'No disqualified candidates',
  all: 'No candidates yet',
} as const

/** How far above the end of the list the next page is asked for. */
const LOAD_AHEAD = '400px'

/** The jobs kept open on the page, the latest last. */
const withJob = (jobs: string[], job: string): string[] =>
  [...jobs.filter((kept) => kept !== job), job].slice(-3)

/** Everyone who has applied to any job the person can see. */
function CandidatesPage() {
  // The address holds the tab, search, filters and sort (lib/candidates/view).
  // It is a copy: it reaches the page a moment after it's written, too late for
  // a second tick made straight after the first.
  const address = useSearchParams().toString()
  const [view, setView] = useState(() => readView(address))
  const query = viewQuery(view)
  // What is typed, and the search it becomes once the typing stops.
  const [text, setText] = useState(view.q)
  const settled = useSettledValue(text).trim()

  const show = (next: CandidateListView): void => {
    setView(next)
    // In place, not a step of its own: Back leaves the page.
    window.history.replaceState(null, '', viewHref(next))
  }
  const search = useEffectEvent((q: string) => {
    if (q !== view.q) show({ ...view, q })
  })
  useEffect(() => {
    queueMicrotask(() => search(settled))
  }, [settled])
  // The address changed from outside, as by the sidebar's link to this page.
  const follow = useEffectEvent(() => {
    // On the way to another page, the address is already that page's.
    if (window.location.pathname !== CANDIDATES_PATH) return
    const asked = readView(window.location.search)
    if (viewQuery(asked) === query) return
    setView(asked)
    setText(asked.q)
  })
  useEffect(() => {
    queueMicrotask(() => follow())
  }, [address])
  const clearAll = (): void => {
    setText('')
    show({ ...view, ...NO_LIST_FILTERS, q: '' })
  }

  // Whose profile is open over the list. The address holds that too, so a link
  // or a reload opens it, and Back closes it.
  const open = readOpened(address)
  const stars = useStarred(useHiringMe().data?.user_id)
  const tags = useTags().data
  const candidates = useCandidates(view, open !== null, stars.ids)
  const { data, isPlaceholderData, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } =
    candidates
  const rows = useMemo(() => peopleOf(data?.pages), [data])
  const first = data?.pages[0]
  const counts = first?.counts
  // The last view's rows stay up while a search or filter loads, but not another tab's.
  const [shownTab, setShownTab] = useState(view.tab)
  if (data && !isPlaceholderData && shownTab !== view.tab) setShownTab(view.tab)
  const loading = !data || (isPlaceholderData && shownTab !== view.tab)

  // Back from someone's contract: the same place in the same list.
  const scroller = useRef<HTMLDivElement>(null)
  const top = useRef(0)
  const [returning, setReturning] = useState(() =>
    typeof window === 'undefined' ? null : readListPosition(query),
  )
  const reached =
    !loading && (rows.length >= (returning?.rows ?? 0) || !hasNextPage || isFetchNextPageError)
  useEffect(() => {
    if (returning && !loading && !reached && !isFetching) void fetchNextPage()
  }, [returning, loading, reached, isFetching, fetchNextPage])
  useLayoutEffect(() => {
    if (!returning || !reached || !scroller.current) return
    scroller.current.scrollTop = returning.top
    top.current = returning.top
    queueMicrotask(() => setReturning(null))
  }, [returning, reached])
  // A new search, filter, sort or tab starts at the top.
  const shownQuery = useRef(query)
  useLayoutEffect(() => {
    if (shownQuery.current === query) return
    shownQuery.current = query
    top.current = 0
    scroller.current?.scrollTo?.({ top: 0 })
  }, [query])
  const keepPosition = useEffectEvent(() =>
    keepListPosition(
      isContractPath(window.location.pathname)
        ? { query, top: top.current, rows: rows.length }
        : null,
    ),
  )
  useEffect(() => () => keepPosition(), [])

  // The next page loads as the end of the list comes near.
  const end = useRef<HTMLDivElement>(null)
  const loadMore = useEffectEvent(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage()
  })
  useEffect(() => {
    if (!end.current || !hasNextPage || typeof IntersectionObserver === 'undefined') return
    // Watched again after each page, so a tall window that still shows the end keeps going.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore()
      },
      { root: scroller.current, rootMargin: LOAD_AHEAD },
    )
    observer.observe(end.current)
    return () => observer.disconnect()
  }, [hasNextPage, rows.length, isFetching])

  const walk = useListWalk(
    { view, rows, first, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage },
    open,
  )
  const [wasOpen, setWasOpen] = useState(open !== null)
  const [full, setFull] = useState(false)
  // A profile belongs to its job, and so does a row's menu. The jobs before stay,
  // closed: their Undo is still wanted.
  const [profiles, setProfiles] = useState<{ current: string; jobs: string[]; still: boolean }>({
    current: '',
    jobs: [],
    still: false,
  })
  const openJob = open?.jobId
  if (openJob && (openJob !== profiles.current || !profiles.jobs.includes(openJob))) {
    const { jobs } = profiles
    setProfiles({
      current: openJob,
      jobs: withJob(jobs, openJob),
      still: wasOpen,
    })
  }
  if (wasOpen !== (open !== null)) {
    setWasOpen(open !== null)
    // Opened from the list, a profile is the side panel. Full view lasts until it's closed.
    if (open) setProfiles((kept) => ({ ...kept, still: false }))
    else setFull(false)
  }
  const openProfile = (to: ApplicationRef, at: string | null): void => {
    const href = candidatesHref(view, { ...to, at: at === to.applicationId ? null : at })
    // One step, however many profiles are looked through, so Back closes them.
    if (open) window.history.replaceState(null, '', href)
    else window.history.pushState(null, '', href)
  }
  const closeProfile = (): void => {
    if (!open) return
    const href = viewHref(view)
    if (isOneBack(href)) window.history.back()
    else window.history.replaceState(null, '', href)
  }
  const [menu, setMenu] = useState<(ListMenu & { jobId: string; group: boolean }) | null>(null)
  const [toast, setToast] = useState<JobToastState | null>(null)
  const dismissToast = useCallback(() => setToast(null), [])
  const closeMenu = (): void => setMenu((last) => last && { ...last, open: false })

  /** Everyone in the list, from every page, or null if it changed or didn't load. */
  async function loadEveryone(): Promise<CandidateRow[] | null> {
    // Another list is still on its way, and these are the last one's rows.
    if (isPlaceholderData) return null
    let [pages, more] = [data?.pages, hasNextPage]
    while (more) {
      const next = await fetchNextPage({ cancelRefetch: false })
      if (shownQuery.current !== query) return null
      if (next.isError) {
        setToast({
          id: Date.now(),
          kind: 'error',
          message: apiMessage(next.error, 'That did not go through. Try again.'),
        })
        return null
      }
      pages = next.data?.pages
      more = next.hasNextPage
    }
    return peopleOf(pages)
  }
  const selection = useSelection({ rows, loadEveryone, stars, onToast: setToast })
  // What was changed on a profile, or undone after, shows once it's closed.
  const saving = useIsMutating() > 0
  const changed = useRef(false)
  const queryClient = useQueryClient()
  useEffect(() => {
    if (saving) changed.current = true
    else if (!openJob && changed.current) {
      changed.current = false
      void queryClient.invalidateQueries({ queryKey: queryKeys.candidates })
    }
  }, [saving, openJob, queryClient])

  // A 401 means the session has ended: the layout is already on its way to
  // sign-in, so the placeholder stays rather than an error flashing first.
  if (candidates.isError && !data && !isUnauthorized(candidates.error))
    return <DashboardErrorState kind="unknown" onRetry={() => void candidates.refetch()} />

  const empty = emptyKind(view, counts?.all, first?.matchesInOtherTabs ?? false)
  const filterProps = {
    tab: view.tab,
    value: view,
    options: first?.options && { ...first.options, tags: tags ?? [] },
    onChange: (filters: Partial<CandidateListView>) => show({ ...view, ...filters }),
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <header className="flex h-[44px] shrink-0 items-center border-b-[0.5px] border-border-transparent-medium">
        <h1 className="pl-[18px] text-body-xs leading-19_2 text-text-primary">Candidates</h1>
      </header>

      <Tabs
        aria-label="Candidates by status"
        tabs={TABS.map((tab) => ({ ...tab, count: counts?.[tab.key] }))}
        value={view.tab}
        onValueChange={(tab) => show(withTab(view, tab))}
        leading={
          <span className="inline-flex p-[10px] text-text-primary">
            <DashboardIcon name="list-bullet-outline" size={11} />
          </span>
        }
        trailing={
          <>
            <CandidatesFilter {...filterProps} />
            <CandidatesSort value={view.sort} onChange={(sort) => show({ ...view, sort })} />
          </>
        }
      />

      <div className="flex shrink-0 flex-col gap-[16px] px-[16px] pt-[12px] pb-[20px]">
        <div className="w-[240px]">
          <TextInput
            size="md"
            showLabel={false}
            aria-label="Search by name or email"
            placeholder="Search by name or email"
            value={text}
            onChange={(event) => setText(event.target.value)}
            showPrefixIcon
            // Placeholder grey in the design, not the input's default icon colour.
            prefixIcon={
              <span className="inline-flex text-text-input-placeholder">
                <DashboardIcon name="magnifying-glass-outline" size={14} />
              </span>
            }
          />
        </div>
        <CandidatesFilterChips {...filterProps} />
      </div>

      {loading ? (
        <JobsLoading view="list" label="Loading candidates" />
      ) : rows.length === 0 ? (
        <div role="status" className="flex min-h-0 flex-1 flex-col">
          {empty === 'other-tabs' ? (
            <ListMessage
              title="No candidates found"
              detail="There are matches in other tabs."
              action={{
                label: 'Search all candidates',
                onClick: () => show(withTab(view, 'all')),
              }}
            />
          ) : empty === 'no-matches' ? (
            <ListMessage
              title="No candidates found"
              detail="Try another name or clear your filters."
              action={{ label: 'Clear search and filters', onClick: clearAll }}
            />
          ) : empty === 'none' ? (
            <ListMessage
              title="No candidates yet"
              detail="Candidates appear here when they apply to a job."
            />
          ) : (
            <ListMessage title={EMPTY_TAB[view.tab]} />
          )}
        </div>
      ) : (
        <div
          ref={scroller}
          onScroll={(event) => {
            top.current = event.currentTarget.scrollTop
          }}
          className="@container relative min-h-0 flex-1 overflow-auto overscroll-none"
        >
          <PeopleTable
            rows={rows}
            hrefFor={(to) => candidatesHref(view, to)}
            onOpen={(to, row) => openProfile(to, row.applicationId)}
            menuId={menu?.open ? menu.appId : null}
            currentId={open && (open.at ?? open.applicationId)}
            checked={selection.checked}
            starred={stars.ids}
            onCheck={selection.check}
            onCheckAll={selection.checkAll}
            selection={selection.bar}
            onMenu={({ applicationId, jobId, name, email }, at) => {
              // Its own button closes it again.
              if (at.button && menu?.open && menu.appId === applicationId) return closeMenu()
              const group =
                selection.menuGroup !== undefined && selection.checked.has(applicationId)
              if (!group) setProfiles((kept) => ({ ...kept, jobs: withJob(kept.jobs, jobId) }))
              setMenu({
                ...at,
                id: Date.now(),
                jobId,
                appId: applicationId,
                name,
                email,
                open: true,
                group,
              })
            }}
          />
          <div ref={end} />
          {hasNextPage ? (
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="sticky left-[16px] mb-[24px] ml-[16px] w-fit"
              loading={candidates.isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              Load more
            </Button>
          ) : null}
        </div>
      )}

      {profiles.jobs.map((jobId) => (
        <ApplicationsView
          key={jobId}
          jobId={jobId}
          openAppId={jobId === openJob ? open?.applicationId : null}
          over={{
            walk,
            full,
            onFullChange: setFull,
            still: profiles.still,
            away: openJob !== undefined && openJob !== jobId,
            onGo: (to, sameRow) =>
              openProfile(to, sameRow && open ? (open.at ?? open.applicationId) : null),
            onClose: closeProfile,
            menu: menu?.jobId === jobId && !menu.group ? menu : null,
            onMenuClose: closeMenu,
            onGone: selection.letGo,
            onToast: setToast,
          }}
        />
      ))}
      {menu?.open && menu.group && selection.menuGroup ? (
        // On a ticked row: for everyone ticked, whatever job they're in.
        <CandidateRowMenu
          key={menu.id}
          pointer={{ ...menu, onClose: closeMenu }}
          row={{ ...NO_APPLICANT, id: menu.appId, name: menu.name, email: menu.email }}
          stages={[]}
          group={selection.menuGroup}
          canDecide={selection.canDecide}
          onView={closeMenu}
          onPick={closeMenu}
          onAddNote={closeMenu}
          onCompose={closeMenu}
          onSchedule={closeMenu}
          onToggleFollow={closeMenu}
          onDownloadCv={closeMenu}
        />
      ) : null}
      {selection.windows}
      <JobToast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}

/** `useSearchParams` needs a Suspense boundary to keep the route statically renderable. */
export default function CandidatesRoute() {
  return (
    <Suspense fallback={null}>
      <CandidatesPage />
    </Suspense>
  )
}
