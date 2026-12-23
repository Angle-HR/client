'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'

import { AddStageDialog } from '@/components/applications/add-stage-dialog'
import { BulkBar } from '@/components/applications/bulk-bar'
import {
  BulkEmailComposer,
  type KeptBulkEmail,
} from '@/components/applications/bulk-email-composer'
import { findResume, openApplicationFile } from '@/components/applications/candidate-files'
import { CandidatePanel } from '@/components/applications/candidate-panel'
import { CandidatesBoard, boardOrder } from '@/components/applications/candidates-board'
import {
  CandidatesTopBar,
  JobHeader,
  WorkflowBanner,
  type HeaderPerson,
} from '@/components/applications/candidates-header'
import { CandidatesTable } from '@/components/applications/candidates-table'
import {
  CandidatesToolbar,
  type CandidatesView,
} from '@/components/applications/candidates-toolbar'
import { DisqualifyDialog } from '@/components/applications/disqualify-dialog'
import { DiscardNoteDialog } from '@/components/applications/notes/note-dialogs'
import { OfferPromptDialog } from '@/components/applications/offer-dialog'
import { PANEL_LEAVE_MS, PanelFrame } from '@/components/applications/panel-frame'
import { NoMatches } from '@/components/dashboard/no-matches'
import { JobToast, type JobToastState } from '@/components/jobs/job-toast'
import { Button } from '@/components/ui'
import { usePresence } from '@/components/ui/shared/use-presence'
import { canDecideApplications } from '@/lib/applications/access'
import {
  NO_FILTERS,
  activeFilters,
  filterQuery,
  filtersOnPage,
  passesOnPage,
} from '@/lib/applications/filters'
import { NO_DRAFTS, hasUnsaved, type NoteDrafts } from '@/lib/applications/note-text'
import { keepPanelView, readPanelView } from '@/lib/applications/panel-view'
import { DEFAULT_SORT, sortApplicants, sortsOnPage } from '@/lib/applications/sort'
import {
  ALL_TAB,
  firstName,
  stageForTab,
  stageOfKind,
  stageTabs,
  type CandidateTarget,
  type StageTab,
} from '@/lib/applications/stages'
import { useStarred } from '@/lib/applications/starred'
import { apiMessage, colourFor } from '@/lib/jobs/api'
import { previewJobFrom } from '@/lib/jobs/application-preview'
import {
  useBulkMoveStage,
  useCreateStage,
  useDisqualifyApplication,
  useFollowApplication,
  useMoveApplicationStage,
} from '@/lib/mutations'
import {
  useApplicantSettings,
  useApplications,
  useDisqualificationReasons,
  useHiringMe,
  useJob,
  useJobMembers,
  usePeople,
  useStages,
  useTags,
} from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { nextSelection } from '@/lib/selection'
import { useSettledValue } from '@/lib/use-settled-value'

import type { SelectGroup } from '@/components/applications/bulk-bar'
import type { RestoredDraft } from '@/components/applications/candidate-communications'
import type { PanelTab } from '@/components/applications/candidate-panel'
import type { DisqualifyDecision } from '@/components/applications/disqualify-dialog'
import type { Applicant } from '@/lib/applications/api'
import type { CandidateFilters } from '@/lib/applications/filters'
import type { PipelineStage } from '@/lib/applications/pipeline'
import type { CandidateSort } from '@/lib/applications/sort'
import type { ApiJobMember } from '@/lib/jobs/api-types'
import type { JobMemberRole } from '@/lib/requests'

interface ApplicationsViewProps {
  jobId: string
  /** The jobs page this was opened from, for the top bar's "Jobs" link. */
  backHref?: string | null
}

/**
 * The decision target for a table row. Rows carry no canDecide, so it is taken as
 * true here: the server refuses a flagged row's rejection for anyone but its last opener.
 */
function targetOfRow(row: Applicant): CandidateTarget {
  return {
    id: row.id,
    name: row.name || row.email,
    status: row.status,
    stageId: row.stageId,
    canDecide: true,
  }
}

/**
 * The candidates of one job, in the designer's table: the job's stage tabs,
 * the search, bulk moves, and a side panel per candidate.
 */
function ApplicationsView({ jobId, backHref }: ApplicationsViewProps): ReactElement {
  const [tab, setTab] = useState<StageTab>('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<CandidateSort>(DEFAULT_SORT)
  const [layout, setLayout] = useState<CandidatesView>('list')
  // The pinned toolbar's height, so the grid's column titles pin just under it.
  const [pinnedHeight, setPinnedHeight] = useState(0)
  const measurePinned = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    // Rounded down, so the titles tuck a hair under the toolbar: at a part
    // pixel the rows behind could show between the two.
    const observer = new ResizeObserver(() =>
      setPinnedHeight(Math.floor(node.getBoundingClientRect().height)),
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const [openId, setOpenId] = useState<string | null>(null)
  // Closed at once; the panel stays mounted while it slides out (PanelFrame).
  const [panelOpen, setPanelOpen] = useState(false)
  const [panelFull, setPanelFull] = useState(false)
  const panelMounted = usePresence(panelOpen, PANEL_LEAVE_MS)
  const [openTab, setOpenTab] = useState<PanelTab | undefined>()
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  // The last row ticked or unticked, where a Shift-click's run starts.
  const lastChecked = useRef<string | null>(null)
  // The group ticked from the bar's ▾, and who was in it, for the bar's count.
  const [ticked, setTicked] = useState<{ group: SelectGroup; ids: ReadonlySet<string> } | null>(
    null,
  )
  const clearChecked = (): void => {
    setChecked(new Set())
    setTicked(null)
    lastChecked.current = null
  }
  const [addingStage, setAddingStage] = useState(false)
  const [filters, setFilters] = useState<CandidateFilters>(NO_FILTERS)
  const [openAction, setOpenAction] = useState<'compose' | 'schedule' | 'offer' | undefined>()
  // The ticked candidates being written to, from the selection bar's Email.
  const [emailing, setEmailing] = useState<Applicant[] | null>(null)
  /** A deleted group email that Undo brought back. */
  const [keptEmail, setKeptEmail] = useState<KeptBulkEmail | undefined>()
  // Moving to Offer asks whether to send the letter now.
  const [offerTarget, setOfferTarget] = useState<{
    target: CandidateTarget
    stage: PipelineStage
  } | null>(null)
  const [toast, setToast] = useState<JobToastState | null>(null)

  const job = useJob(jobId)
  const members = useJobMembers(jobId)
  const people = usePeople()
  const me = useHiringMe()
  const stars = useStarred(me.data?.user_id)
  const stageList = useStages(jobId)
  const stages = useMemo<PipelineStage[]>(() => stageList.data ?? [], [stageList.data])
  const tags = useTags()
  const reasons = useDisqualificationReasons()

  // The job-wide counts come from the unfiltered list, so the tabs keep their
  // numbers while one stage is open. A tab whose stage was removed shows All.
  const summary = useApplications(jobId, { q: '' })
  const activeTab: StageTab =
    tab === ALL_TAB || stages.some((stage) => stage.id === tab) ? tab : ALL_TAB
  // Typing waits a moment before it asks.
  const settledSearch = useSettledValue(search)
  const applications = useApplications(jobId, {
    stage: stageForTab(activeTab),
    q: settledSearch,
    ...filterQuery(filters),
  })
  // Some filters and orders are worked out here: every page is loaded, so a
  // row further down the list isn't missed.
  const onPage = filtersOnPage(filters) || sortsOnPage(sort)
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = applications
  const loadingRest = onPage && hasNextPage && !isFetchNextPageError
  useEffect(() => {
    if (loadingRest && !isFetching) void fetchNextPage()
  }, [loadingRest, isFetching, fetchNextPage])

  const counts = summary.data?.pages[0]?.counts ?? {}
  const stageCounts = summary.data?.pages[0]?.stageCounts ?? {}
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  const tabs = stageTabs(stages, stageCounts, total)
  const rows = useMemo<Applicant[]>(() => {
    const loaded = (applications.data?.pages ?? [])
      .flatMap((page) => page.items)
      .filter((row) => passesOnPage(row, filters, stars.ids))
    return sortApplicants(loaded, sort, stages)
  }, [applications.data, sort, stages, filters, stars.ids])
  const loading = applications.isPending || loadingRest
  // How many the open tab holds before the search and filters; unknown until the counts load.
  const tabTotal = summary.data
    ? (tabs.find((item) => item.key === activeTab)?.count ?? 0)
    : undefined
  // Nobody shown because of the search or filters, not because the tab is empty.
  const noMatches =
    rows.length === 0 &&
    !loading &&
    !applications.isError &&
    (settledSearch.trim() !== '' || activeFilters(filters) > 0) &&
    tabTotal !== 0

  // Everyone loaded so far: a search or a tab can hide someone who is ticked.
  const known = useRef(new Map<string, Applicant>())
  // Which list is showing, so ticking a group stops if it changes meanwhile.
  const listShown = JSON.stringify([activeTab, settledSearch, filters])
  const listNow = useRef(listShown)
  useEffect(() => {
    listNow.current = listShown
    for (const page of applications.data?.pages ?? [])
      for (const row of page.items) known.current.set(row.id, row)
  }, [applications.data, listShown])

  const dismissToast = useCallback(() => setToast(null), [])
  const reportError = useCallback(
    (cause: unknown) =>
      setToast({
        id: Date.now(),
        kind: 'error',
        message: apiMessage(cause, 'That did not go through. Try again.'),
      }),
    [],
  )
  // Reviewers are the job's team. A change shows at once and is saved in the
  // background; a failure puts the old team back and says so.
  const saveReviewers = useMutation({
    mutationFn: (rows: ApiJobMember[]) =>
      requests.setJobMembers(
        jobId,
        rows.map((row) => ({
          userId: row.user_id ?? '',
          role: (row.role as JobMemberRole | undefined) ?? 'hiring_manager',
        })),
        job.data?.revision,
      ),
    onMutate: async (rows) => {
      const key = queryKeys.jobMembers(jobId)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<ApiJobMember[]>(key)
      queryClient.setQueryData(key, rows)
      return { previous }
    },
    onError: (cause, _rows, context) => {
      queryClient.setQueryData(queryKeys.jobMembers(jobId), context?.previous)
      reportError(cause)
    },
    // The job's revision moves on with every change, so fetch both again.
    // The jobs lists show the team as Managed by, so they're fetched again too.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobMembers(jobId) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.job(jobId) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
    },
  })

  const openCandidate = useCallback(
    (appId: string, panelTab?: PanelTab, action?: 'compose' | 'schedule' | 'offer') => {
      setOpenTab(panelTab)
      setOpenAction(action)
      setRestoredDraft(null)
      setOpenId(appId)
      setPanelFull(readPanelView().full)
      setPanelOpen(true)
    },
    [],
  )
  const queryClient = useQueryClient()
  const closeCandidate = useCallback(() => {
    setPanelOpen(false)
    // Reading a record opens it on the server, so its row is no longer New.
    // The list reloads now rather than on opening, which under the New filter
    // would take the row away from the panel's arrows.
    const read = rows.some(
      (row) => row.isNew && queryClient.getQueryData(queryKeys.application(jobId, row.id)),
    )
    if (read)
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.applications(jobId), 'list'] })
  }, [queryClient, jobId, rows])

  // A note being written in the panel: leaving the candidate asks first, and
  // Undo opens them again with it (Figma 12472:145229).
  const noteDrafts = useRef<NoteDrafts>(NO_DRAFTS)
  const [leaving, setLeaving] = useState<{ next: () => void } | null>(null)
  const [restoredNotes, setRestoredNotes] = useState<{
    appId: string
    drafts: NoteDrafts
    at: number
  } | null>(null)
  // A deleted email whose Undo came after leaving its candidate: it opens them
  // again with it.
  const [restoredDraft, setRestoredDraft] = useState<{
    appId: string
    draft: RestoredDraft
    at: number
  } | null>(null)
  function leaveNotes(next: () => void): void {
    if (hasUnsaved(noteDrafts.current)) {
      setLeaving({ next })
      return
    }
    setRestoredNotes(null)
    next()
  }

  const settings = useApplicantSettings()
  const sendEmails = settings.data?.send_status_emails
  const move = useMoveApplicationStage(jobId)
  const disqualify = useDisqualifyApplication(jobId)
  const bulk = useBulkMoveStage(jobId)
  const follow = useFollowApplication(jobId)
  const createStage = useCreateStage(jobId)
  // Disqualify asks for a reason: for one candidate, or for every ticked one.
  const [disqualifyTarget, setDisqualifyTarget] = useState<CandidateTarget | Applicant[] | null>(
    null,
  )
  // A move shows at once and can be followed by another; Disqualify and bulk
  // moves wait for the server, which may refuse some.
  const saving = disqualify.isPending || bulk.isPending
  const disqualifiedStage = stageOfKind(stages, 'disqualified')

  function done(message: string): void {
    setToast({ id: Date.now(), kind: 'done', message })
  }

  /** A Move to pick: Disqualified opens the dialog; any other stage moves at once. */
  function pickStage(target: CandidateTarget, stage: PipelineStage): void {
    if (!canDecide) return
    if (stage.kind === 'disqualified') {
      setDisqualifyTarget(target)
      return
    }
    if (stage.kind === 'offer') {
      setOfferTarget({ target, stage })
      return
    }
    moveTo(target, stage)
  }

  /**
   * Moves at once. `thenOffer` then opens the offer form on the candidate.
   * The toast says it in words, "Sofia moved to Interview", with Undo;
   * Undo then says "Sofia moved back to Shortlisted". Not in Figma, whose
   * toast is "Sofia → {Stage}" (11311:249927): the user's call (22 Dec).
   * Undo is offered when the stage they came from is one Move to can reach
   * (not Applied, where everyone starts).
   */
  function moveTo(target: CandidateTarget, stage: PipelineStage, thenOffer = false): void {
    setOfferTarget(null)
    const from = stages.find((candidate) => candidate.id === target.stageId)
    const canGoBack = from !== undefined && from.kind !== 'applied' && from.kind !== 'disqualified'
    move.mutate(
      { appId: target.id, stage_id: stage.id },
      {
        onSuccess: () => {
          setToast({
            id: Date.now(),
            kind: 'done',
            message: `${firstName(target.name)} moved to ${stage.name}`,
            onUndo: canGoBack
              ? () =>
                  move.mutate(
                    { appId: target.id, stage_id: from.id },
                    {
                      onSuccess: () => done(`${firstName(target.name)} moved back to ${from.name}`),
                      onError: reportError,
                    },
                  )
              : undefined,
          })
          if (thenOffer) {
            openCandidate(target.id, 'communications', 'offer')
          }
        },
        onError: reportError,
      },
    )
  }

  /** Disqualifies with the chosen reason. The server cannot undo it, so there is no Undo. */
  function disqualifyCandidate(target: CandidateTarget, decision: DisqualifyDecision): void {
    if (!disqualifiedStage) return
    setDisqualifyTarget(null)
    disqualify.mutate(
      {
        appId: target.id,
        status: target.status,
        canDecide: target.canDecide,
        stageId: disqualifiedStage.id,
        reason: decision.reason,
        note: decision.note || undefined,
        message: decision.messages?.get(target.id),
      },
      {
        onSuccess: () => done(`${firstName(target.name)} disqualified`),
        onError: reportError,
      },
    )
  }

  /** Moves every ticked candidate. The server answers for each, so some may be refused. */
  function moveChecked(stage: PipelineStage, decision?: DisqualifyDecision): void {
    const ids = [...checked]
    setDisqualifyTarget(null)
    bulk.mutate(
      {
        application_ids: ids,
        stage_id: stage.id,
        reason: decision?.reason,
        note: decision?.note || undefined,
        messages: decision?.messages,
      },
      {
        onSuccess: (results) => {
          const refused = results.filter((item) => !item.ok).length
          clearChecked()
          if (refused === 0) {
            done(`${ids.length} candidate${ids.length === 1 ? '' : 's'} moved to ${stage.name}`)
            return
          }
          const moved = ids.length - refused
          setToast({
            id: Date.now(),
            kind: 'error',
            message: `${refused} of ${ids.length} candidates couldn’t be moved`,
            detail: `${moved === 0 ? 'None' : `The other ${moved}`} moved to ${stage.name}. Flagged and ended applications stay where they are.`,
          })
        },
        onError: reportError,
      },
    )
  }

  /** Left out of a group email or decision: the count in the bar follows. */
  function untick(id: string): void {
    setChecked((current) => new Set([...current].filter((item) => item !== id)))
  }

  /** The rows of everyone ticked, shown or not. */
  function checkedRows(): Applicant[] {
    return [...checked].flatMap((id) => known.current.get(id) ?? [])
  }

  function pickBulkStage(stage: PipelineStage): void {
    if (stage.kind === 'disqualified') setDisqualifyTarget(checkedRows())
    else moveChecked(stage)
  }

  /** Ticks or picks a candidate; `range` runs from the last one, in `order` (on-screen order). */
  function check(order: ReadonlyArray<string>, id: string, range: boolean): void {
    const anchor = lastChecked.current
    setChecked((current) => nextSelection(order, current, anchor, id, range))
    lastChecked.current = id
  }

  /** Ticks a group of the list, in place of what was ticked. Loads every page first. */
  async function selectGroup(group: SelectGroup): Promise<void> {
    if (group === 'none') return clearChecked()
    let { data, hasNextPage: more } = applications
    while (more) {
      const next = await fetchNextPage({ cancelRefetch: false })
      if (listNow.current !== listShown) return
      if (next.isError) return reportError(next.error)
      data = next.data
      more = next.hasNextPage
    }
    const wanted = (row: Applicant): boolean =>
      group === 'all' ||
      (group === 'new' && row.isNew) ||
      (group === 'starred' && stars.ids.has(row.id)) ||
      (group === 'followed' && row.followed)
    const ids = (data?.pages ?? [])
      .flatMap((page) => page.items)
      .filter((row) => passesOnPage(row, filters, stars.ids) && wanted(row))
      .map((row) => row.id)
    lastChecked.current = null
    setChecked(new Set(ids))
    setTicked({ group, ids: new Set(ids) })
    // The bar goes when nobody is ticked, so say why.
    if (ids.length === 0)
      setToast({ id: Date.now(), kind: 'info', message: 'No candidates to select' })
  }

  const howMany = (count: number): string => `${count} candidate${count === 1 ? '' : 's'}`

  /** Follows or unfollows everyone ticked; they stay ticked. */
  async function followChecked(next: boolean): Promise<void> {
    const ids = [...checked].filter((id) => known.current.get(id)?.followed !== next)
    const results = await Promise.allSettled(
      ids.map((appId) => follow.mutateAsync({ appId, follow: next })),
    )
    const refused = results.find((result) => result.status === 'rejected')
    if (refused) reportError(refused.reason)
    else done(`${next ? 'Following' : 'Unfollowed'} ${howMany(checked.size)}`)
  }

  function starChecked(next: boolean): void {
    for (const id of checked) stars.setStarred(id, next)
    done(next ? `Starred ${howMany(checked.size)}` : `Star removed from ${howMany(checked.size)}`)
  }

  /** Figma's toast for following is "Following Sofia" (11311:249929); unfollowing has none. */
  function toggleFollow(appId: string, next: boolean): void {
    follow.mutate(
      { appId, follow: next },
      {
        onSuccess: () => {
          const name = rows.find((row) => row.id === appId)?.name
          if (next && name) done(`Following ${firstName(name)}`)
        },
        onError: reportError,
      },
    )
  }

  /** Downloads the candidate's resume, the first PDF they uploaded (candidate-files). */
  function downloadCv(appId: string): void {
    void queryClient
      .fetchQuery({
        queryKey: queryKeys.application(jobId, appId),
        queryFn: () => requests.getApplication(jobId, appId),
      })
      .then(async (detail) => {
        const name = firstName(rows.find((row) => row.id === appId)?.name ?? '')
        const resume = findResume(detail.files)
        if (!resume) {
          // Not in Figma: without this the click did nothing.
          setToast({
            id: Date.now(),
            kind: 'info',
            message: name ? `${name} has no CV to download` : 'There is no CV to download',
          })
          return
        }
        await openApplicationFile(jobId, appId, resume.id)
        // Figma: "Sofia CV downloaded" (11311:249930).
        done(name ? `${name} CV downloaded` : 'CV downloaded')
      })
      .catch(reportError)
  }

  const view = job.data
  // The server lets only the creator, a hiring manager or recruiter, or job.manage_any change a status.
  const canDecide = canDecideApplications({
    meUserId: me.data?.user_id,
    creatorId: view?.created_by,
    members: members.data ?? [],
    permissions: me.data?.permissions,
  })
  const preview = view ? previewJobFrom(view, '') : null
  const details = view
    ? [view.job_code, preview?.team, preview?.workplace, preview?.location].filter(
        (part): part is string => Boolean(part),
      )
    : []

  const hiringPeople = people.data ?? []
  const creatorPerson = view?.created_by
    ? hiringPeople.find((person) => person.id === view.created_by)
    : undefined
  const creator: HeaderPerson | null = creatorPerson
    ? {
        name: creatorPerson.name,
        colour: creatorPerson.colour,
        avatarUrl: creatorPerson.avatarUrl,
        email: creatorPerson.email,
        team: creatorPerson.team,
        timezone: creatorPerson.timezone,
      }
    : null
  const reviewers: HeaderPerson[] = (members.data ?? [])
    .filter((member) => member.name)
    .map((member) => {
      const person = hiringPeople.find((p) => p.id === member.user_id)
      return {
        name: member.name ?? '',
        // Someone not in the people list still gets their own tint, never grey.
        colour: person?.colour ?? colourFor(member.user_id || member.name || ''),
        avatarUrl: person?.avatarUrl,
      }
    })

  // A stage tab shows that stage's column alone.
  const gridStages =
    activeTab === ALL_TAB ? stages : stages.filter((stage) => stage.id === activeTab)

  const checkedShown = rows.filter((row) => checked.has(row.id))
  // The selection's count and actions: over the table's header row, or in
  // the grid's search row (the grid has no header row; see BulkBar).
  const bulkBar =
    checked.size > 0 ? (
      <BulkBar
        count={checked.size}
        group={ticked && [...checked].every((id) => ticked.ids.has(id)) ? ticked.group : undefined}
        options={stages
          .filter((stage) => stage.kind !== 'applied')
          .map((stage) => ({ stage, enabled: canDecide }))}
        pending={bulk.isPending}
        disabled={!canDecide}
        onPick={pickBulkStage}
        onClear={clearChecked}
        onSelect={(group) => void selectGroup(group)}
        onEmail={() => setEmailing(checkedRows())}
        onDisqualify={() => setDisqualifyTarget(checkedRows())}
        // Someone ticked but hidden by a search may not be followed: offer Follow.
        allFollowed={
          checkedShown.length === checked.size && checkedShown.every((row) => row.followed)
        }
        onFollow={(next) => void followChecked(next)}
        allStarred={[...checked].every((id) => stars.ids.has(id))}
        onStar={stars.ready ? starChecked : undefined}
        place={layout === 'grid' ? 'toolbar' : 'header'}
      />
    ) : undefined

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <CandidatesTopBar title={view?.title ?? ''} total={total} backHref={backHref} />
      {/* `relative` keeps the rows' sr-only labels (absolutely placed) inside this
          scroller. Without it they stretch the page behind the list, which then
          scrolls on into a blank gap. No bounce at the ends (overscroll-none):
          it drags the pinned toolbar and titles along after a fast scroll. */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none">
        {/* Figma 10670:729414: 40px top, 32px sides and bottom, 20px between rows. */}
        <section className="flex flex-col gap-[20px] px-[32px] pt-[40px] pb-[32px]">
          <JobHeader
            title={view?.title ?? ''}
            details={details}
            creator={creator}
            reviewers={reviewers}
            publishedOn={view?.published_at?.slice(0, 10) ?? ''}
            reviewerPicker={
              canDecide && view
                ? {
                    // The creator always has access, and the API refuses them in the team.
                    people: hiringPeople
                      .filter((person) => person.id && person.id !== view.created_by)
                      .map((person) => ({
                        id: person.id as string,
                        name: person.name,
                        colour: person.colour,
                        avatarUrl: person.avatarUrl,
                      })),
                    selectedIds: (members.data ?? []).flatMap((member) =>
                      member.user_id ? [member.user_id] : [],
                    ),
                    onChange: (ids) => {
                      const current = members.data ?? []
                      // Anyone kept keeps their role; anyone added joins as a hiring manager, as Assign does.
                      saveReviewers.mutate(
                        ids.map(
                          (id) =>
                            current.find((member) => member.user_id === id) ?? {
                              user_id: id,
                              name: hiringPeople.find((person) => person.id === id)?.name,
                              role: 'hiring_manager',
                            },
                        ),
                      )
                    },
                  }
                : undefined
            }
          />
          <WorkflowBanner />
        </section>
        {/* Figma: the stage bar spans the card straight under the header. */}
        <CandidatesToolbar
          tab={activeTab}
          onTabChange={setTab}
          tabs={tabs}
          onAddStage={canDecide ? () => setAddingStage(true) : undefined}
          tags={tags.data ?? []}
          filters={filters}
          onFiltersChange={setFilters}
          search={search}
          onSearchChange={setSearch}
          sort={sort}
          onSortChange={setSort}
          view={layout}
          onViewChange={setLayout}
          selection={layout === 'grid' ? bulkBar : undefined}
          ref={measurePinned}
        />
        {/* 20px under the search, kept at the end of the pinned toolbar.
            Figma (Job Creation/empty, ATS page): the table runs across the
            whole card, so "Candidate" and the names land on the title's line
            (12px + the 17px checkbox + 4px). The messages, the grid and Load
            more start on that line too (32px in). */}
        <div className={`flex flex-col ${noMatches ? 'flex-1' : 'gap-[20px] pb-[24px]'}`}>
          {applications.isError ? (
            <p role="alert" className="px-[32px] text-body-s text-text-secondary">
              We couldn&apos;t load the applications. Try again in a moment.
            </p>
          ) : noMatches ? (
            <NoMatches
              noun="candidate"
              hidden={tabTotal}
              onClear={() => {
                setSearch('')
                setFilters(NO_FILTERS)
              }}
            />
          ) : rows.length === 0 && !loading ? (
            <p className="px-[32px] text-body-s text-text-secondary">No applications here yet.</p>
          ) : (
            <>
              {layout === 'grid' ? (
                <div className="px-[32px]">
                  <CandidatesBoard
                    rows={rows}
                    // A stage tab shows that stage's column alone.
                    stages={gridStages}
                    selectedId={panelOpen ? openId : null}
                    onOpen={openCandidate}
                    checked={checked}
                    onCheck={(id, { range }) => check(boardOrder(rows, gridStages), id, range)}
                    onMove={(row, stage) => pickStage(targetOfRow(row), stage)}
                    canDecide={canDecide}
                    stickyTop={pinnedHeight}
                  />
                </div>
              ) : (
                // The table scrolls sideways in its own rows, so its header can pin (see CandidatesTable).
                <CandidatesTable
                  rows={rows}
                  stages={stages}
                  selectedId={panelOpen ? openId : null}
                  checked={checked}
                  starred={stars.ids}
                  onCheck={(id, { range }) =>
                    check(
                      rows.map((row) => row.id),
                      id,
                      range,
                    )
                  }
                  onOpen={openCandidate}
                  onPick={(row, stage) => pickStage(targetOfRow(row), stage)}
                  onAddStage={canDecide ? () => setAddingStage(true) : undefined}
                  onToggleFollow={(row) => toggleFollow(row.id, !row.followed)}
                  onDownloadCv={(row) => downloadCv(row.id)}
                  canDecide={canDecide}
                  selection={layout === 'list' ? bulkBar : undefined}
                  onCheckAll={(all) => {
                    if (!all) return clearChecked()
                    // Everyone shown, on top of anyone ticked before a search hid them.
                    setChecked((current) => new Set([...current, ...rows.map((row) => row.id)]))
                    lastChecked.current = null
                  }}
                  stickyTop={pinnedHeight}
                />
              )}
            </>
          )}

          {hasNextPage && !loadingRest ? (
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="mx-[32px] w-fit"
              loading={applications.isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              Load more
            </Button>
          ) : null}
        </div>
      </div>

      {panelMounted && openId ? (
        <PanelFrame open={panelOpen} full={panelFull} onClose={() => leaveNotes(closeCandidate)}>
          <CandidatePanel
            active={panelOpen}
            full={panelFull}
            onFullChange={(full) => {
              setPanelFull(full)
              keepPanelView({ full })
            }}
            key={`${openId}:${openAction ?? ''}:${restoredNotes?.at ?? ''}:${restoredDraft?.at ?? ''}`}
            initialNotes={restoredNotes?.appId === openId ? restoredNotes.drafts : undefined}
            initialDraft={restoredDraft?.appId === openId ? restoredDraft.draft : undefined}
            onRestoreDraft={(draft) =>
              leaveNotes(() => {
                openCandidate(openId, 'communications', 'compose')
                setRestoredDraft({ appId: openId, draft, at: Date.now() })
              })
            }
            onNoteDrafts={(drafts) => {
              noteDrafts.current = drafts
            }}
            jobId={jobId}
            appId={openId}
            rows={rows}
            stages={stages}
            reasons={reasons.data ?? []}
            initialTab={openTab}
            initialAction={openAction}
            jobTitle={view?.title ?? ''}
            onNotify={done}
            onToast={(next) => setToast({ ...next, id: Date.now() })}
            onOpen={(id) => leaveNotes(() => openCandidate(id))}
            onClose={() => leaveNotes(closeCandidate)}
            onError={reportError}
            sendEmails={sendEmails}
            pending={saving}
            canDecide={canDecide}
            canCreateTags={me.data?.permissions?.includes('job.manage_any') ?? false}
            onPick={pickStage}
            onDisqualify={disqualifyCandidate}
            onToggleFollow={toggleFollow}
            starred={stars.ids.has(openId)}
            onToggleStar={stars.ready ? stars.setStarred : undefined}
            onDownloadCv={downloadCv}
          />
        </PanelFrame>
      ) : null}
      {leaving ? (
        <DiscardNoteDialog
          onClose={() => setLeaving(null)}
          onDiscard={() => {
            const appId = openId
            const drafts = noteDrafts.current
            setLeaving(null)
            noteDrafts.current = NO_DRAFTS
            leaving.next()
            setToast({
              id: Date.now(),
              kind: 'warning',
              message: 'Note discarded',
              onUndo: appId
                ? () => {
                    setRestoredNotes({ appId, drafts, at: Date.now() })
                    openCandidate(appId, 'notes')
                  }
                : undefined,
            })
          }}
        />
      ) : null}
      {disqualifyTarget ? (
        <DisqualifyDialog
          key={Array.isArray(disqualifyTarget) ? 'bulk' : disqualifyTarget.id}
          jobId={jobId}
          name={
            Array.isArray(disqualifyTarget)
              ? howMany(disqualifyTarget.length)
              : disqualifyTarget.name
          }
          recipients={
            Array.isArray(disqualifyTarget)
              ? disqualifyTarget.map((row) => ({ id: row.id, name: row.name || row.email }))
              : [{ id: disqualifyTarget.id, name: disqualifyTarget.name }]
          }
          onRemove={
            Array.isArray(disqualifyTarget)
              ? (id) => {
                  setDisqualifyTarget(disqualifyTarget.filter((row) => row.id !== id))
                  untick(id)
                }
              : undefined
          }
          reasons={reasons.data ?? []}
          sendEmails={sendEmails}
          pending={saving}
          onCancel={() => setDisqualifyTarget(null)}
          onConfirm={(decision) => {
            if (Array.isArray(disqualifyTarget)) {
              if (disqualifiedStage) moveChecked(disqualifiedStage, decision)
            } else {
              disqualifyCandidate(disqualifyTarget, decision)
            }
          }}
        />
      ) : null}
      {emailing ? (
        <BulkEmailComposer
          jobId={jobId}
          recipients={emailing}
          kept={keptEmail}
          onRemove={(row) => {
            setEmailing(emailing.filter((item) => item.id !== row.id))
            untick(row.id)
          }}
          onDiscard={(kept) => {
            const to = emailing
            setEmailing(null)
            setKeptEmail(undefined)
            if (!kept) return
            setToast({
              id: Date.now(),
              kind: 'done',
              message: 'Draft deleted',
              onUndo: () => {
                setKeptEmail(kept)
                setEmailing(to)
              },
            })
          }}
          onToast={(next) => setToast({ ...next, id: Date.now() })}
          onPartlySent={(left) => {
            // Only those still waiting for theirs stay ticked.
            setEmailing([...left])
            setChecked(new Set(left.map((row) => row.id)))
          }}
          onSent={(scheduled) => {
            const count = emailing.length
            const sent = new Set(emailing.map((row) => row.id))
            setEmailing(null)
            setKeptEmail(undefined)
            // Anyone ticked while it was being written stays ticked.
            setChecked((current) => new Set([...current].filter((id) => !sent.has(id))))
            const emails = `${count} email${count === 1 ? '' : 's'}`
            if (scheduled) done(`${emails} scheduled`)
            else
              done(
                `${emails} ${count === 1 ? 'is' : 'are'} on ${count === 1 ? 'its' : 'their'} way`,
              )
          }}
        />
      ) : null}
      {offerTarget ? (
        <OfferPromptDialog
          name={firstName(offerTarget.target.name)}
          pending={move.isPending}
          onClose={() => setOfferTarget(null)}
          onMoveOnly={() => moveTo(offerTarget.target, offerTarget.stage)}
          onSend={() => moveTo(offerTarget.target, offerTarget.stage, true)}
        />
      ) : null}
      {addingStage ? (
        <AddStageDialog
          pending={createStage.isPending}
          onCancel={() => setAddingStage(false)}
          onConfirm={(name) =>
            createStage.mutate(name, {
              onSuccess: (stage) => {
                setAddingStage(false)
                setTab(stage.id)
                done(`${stage.name} stage added`)
              },
              onError: reportError,
            })
          }
        />
      ) : null}
      <JobToast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}

export { ApplicationsView }
export type { ApplicationsViewProps }
