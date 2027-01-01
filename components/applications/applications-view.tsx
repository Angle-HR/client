'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'

import { AddStageDialog } from '@/components/applications/add-stage-dialog'
import { BulkBar } from '@/components/applications/bulk-bar'
import {
  BulkEmailComposer,
  type KeptBulkEmail,
  type ScheduledBulkEmail,
} from '@/components/applications/bulk-email-composer'
import { findResume, openApplicationFile } from '@/components/applications/candidate-files'
import { CandidatePanel } from '@/components/applications/candidate-panel'
import { CandidateRowMenu, type PointerMenu } from '@/components/applications/candidate-row-menu'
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
import { DeleteCandidateDialog } from '@/components/applications/delete-candidate-dialog'
import { DisqualifyDialog } from '@/components/applications/disqualify-dialog'
import { ExportCandidatesDialog } from '@/components/applications/export-candidates-dialog'
import { InterviewInviteDialog, MoveBackDialog } from '@/components/applications/move-dialogs'
import { DiscardNoteDialog } from '@/components/applications/notes/note-dialogs'
import { OfferPromptDialog } from '@/components/applications/offer-dialog'
import { PANEL_LEAVE_MS, PanelFrame } from '@/components/applications/panel-frame'
import { FollowUpDialog } from '@/components/applications/reengage-menu'
import { OfferDetailsDialog } from '@/components/contracts/offer-details-dialog'
import { NoMatches } from '@/components/dashboard/no-matches'
import { JobToast, type JobToastState } from '@/components/jobs/job-toast'
import { Button } from '@/components/ui'
import { usePresence } from '@/components/ui/shared/use-presence'
import { canDecideApplications, canExportCandidates } from '@/lib/applications/access'
import { NO_APPLICANT } from '@/lib/applications/api'
import { applicantsHref } from '@/lib/applications/candidate-link'
import { bodyOf } from '@/lib/applications/communications'
import { withCatalog } from '@/lib/applications/disqualify-reasons'
import {
  NO_FILTERS,
  activeFilters,
  filterQuery,
  filtersOnPage,
  passesOnPage,
} from '@/lib/applications/filters'
import {
  isBefore,
  moveBackQuestions,
  movesBack,
  skipInvite,
  skipsInvite,
  withdrawalNote,
  type MoveBackQuestions,
} from '@/lib/applications/move-checks'
import { NO_DRAFTS, hasUnsaved, type NoteDrafts } from '@/lib/applications/note-text'
import { keepPanelView, readPanelView } from '@/lib/applications/panel-view'
import { DEFAULT_SORT, sortApplicants, sortsOnPage } from '@/lib/applications/sort'
import {
  ALL_TAB,
  disqualifyPlan,
  findStage,
  firstName,
  stageForTab,
  stageOfKind,
  stageTabs,
  type CandidateTarget,
  type StageTab,
} from '@/lib/applications/stages'
import { useStarred } from '@/lib/applications/starred'
import { fromCandidates, type ApplicationRef } from '@/lib/candidates/links'
import { currentContract } from '@/lib/contracts/contract'
import { contractPath, takeNote } from '@/lib/contracts/paths'
import { download } from '@/lib/download'
import { apiMessage, colourFor } from '@/lib/jobs/api'
import { previewJobFrom } from '@/lib/jobs/application-preview'
import {
  useBulkMoveStage,
  useCancelBulkEmail,
  useCreateStage,
  useDisqualifyApplication,
  useFollowApplication,
  useLeaveJob,
  useCopyToJob,
  useRemoveCopy,
  useMoveApplicationStage,
} from '@/lib/mutations'
import {
  useApplications,
  useDisqualificationReasons,
  useHiringMe,
  useJob,
  useJobMembers,
  useMailbox,
  usePeople,
  useStages,
  useTags,
} from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { nextSelection, type SelectionAnchor } from '@/lib/selection'
import { useSettledValue } from '@/lib/use-settled-value'

import type { SelectGroup } from '@/components/applications/bulk-bar'
import type { RestoredDraft } from '@/components/applications/candidate-communications'
import type { TargetJob } from '@/components/applications/candidate-more-menu'
import type { PanelTab } from '@/components/applications/candidate-panel'
import type { DisqualifyDecision } from '@/components/applications/disqualify-dialog'
import type { MoveBackDecision } from '@/components/applications/move-dialogs'
import type { ReengageChoice } from '@/components/applications/reengage-menu'
import type { ListWalk } from '@/components/candidates/use-list-walk'
import type { ExportFormat } from '@/components/jobs/job-modals'
import type { Applicant } from '@/lib/applications/api'
import type { Message, MessageBody } from '@/lib/applications/communications'
import type { CandidateFilters } from '@/lib/applications/filters'
import type { PipelineStage } from '@/lib/applications/pipeline'
import type { CandidateSort } from '@/lib/applications/sort'
import type { ContractOptions } from '@/lib/contracts/paths'
import type { ApiJobMember } from '@/lib/jobs/api-types'
import type { JobMemberRole } from '@/lib/requests'

interface ApplicationsViewProps {
  jobId: string
  /** The jobs page this was opened from, for the top bar's "Jobs" link. */
  backHref?: string | null
  /** The candidate a shared link asks for: the page starts with them open. */
  openAppId?: string | null
  /** On the Candidates page: only the profile, over that page's own list. `openAppId` says whose. */
  over?: OverList | null
}

/** The ··· menu of someone in that list, at the pointer. */
interface ListMenu extends Omit<PointerMenu, 'onClose'> {
  /** New for every opening. */
  id: number
  appId: string
  name: string
  email: string
  open: boolean
}

interface OverList {
  walk: ListWalk
  full: boolean
  onFullChange: (full: boolean) => void
  /** It takes another profile's place, so it doesn't slide in. */
  still: boolean
  /** Another job's profile has taken its place: it goes at once, and only its toast stays. */
  away: boolean
  /** Opens another profile. `sameRow` is another application of the person who is open. */
  onGo: (to: ApplicationRef, sameRow?: boolean) => void
  onClose: () => void
  /** The last menu opened on someone in this job. Kept once closed, for what was picked in it. */
  menu: ListMenu | null
  onMenuClose: () => void
  /** They were deleted, or moved to another job. */
  onGone: (appId: string) => void
  /** The page shows them, so they stay in one stack whichever job they're from. */
  onToast: (toast: JobToastState | null) => void
}

/** What Undo needs to disqualify someone again as they were. */
interface Disqualification {
  reason?: string
  note?: string
  /** Their rejection email, if moving them back stopped it. */
  email?: Message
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
function ApplicationsView({
  jobId,
  backHref,
  openAppId = null,
  over = null,
}: ApplicationsViewProps): ReactElement {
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
  const [openId, setOpenId] = useState<string | null>(openAppId)
  // Closed at once; the panel stays mounted while it slides out (PanelFrame).
  const [panelOpen, setPanelOpen] = useState(openAppId !== null)
  const [panelFull, setPanelFull] = useState(false)
  const panelMounted = usePresence(panelOpen, PANEL_LEAVE_MS)
  const [openTab, setOpenTab] = useState<PanelTab | undefined>()
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  // The last row ticked or unticked, where a Shift-click's run starts.
  const lastChecked = useRef<SelectionAnchor | null>(null)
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
  const [openAction, setOpenAction] = useState<'compose' | 'schedule' | undefined>()
  // The ticked candidates being written to, from the selection bar's Email.
  const [emailing, setEmailing] = useState<Applicant[] | null>(null)
  // A column of the grid being exported.
  const [exporting, setExporting] = useState<{ stage: PipelineStage; rows: Applicant[] } | null>(
    null,
  )
  /** A deleted group email that Undo brought back. */
  const [keptEmail, setKeptEmail] = useState<KeptBulkEmail | undefined>()
  // Moving to Offer asks whether to send the letter now.
  const [offerTarget, setOfferTarget] = useState<{
    target: CandidateTarget
    stage: PipelineStage
  } | null>(null)
  // Opened by the address, as when a contract closes: as full as it was left.
  useEffect(() => {
    if (openAppId && !over) queueMicrotask(() => setPanelFull(readPanelView().full))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only for the address's own
  }, [openAppId])
  // Back from a contract's page: their stage's tab, and what was done there (Figma 11311:255349).
  useEffect(() => {
    const left = takeNote(jobId)
    if (!left) return
    const refresh = (): Promise<void> =>
      queryClient.invalidateQueries({ queryKey: queryKeys.applications(jobId) })
    // After this first draw, so the toast slides in.
    queueMicrotask(() => {
      setTab(left.stageId)
      const { undo } = left
      setToast({
        id: Date.now(),
        kind: 'done',
        message: left.message,
        onUndo: undo
          ? () => void undo().then(refresh, (cause: unknown) => reportError(cause))
          : undefined,
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once, on the way in
  }, [jobId])
  // The offer's terms, asked for before its contract is written.
  const [offering, setOffering] = useState<CandidateTarget | null>(null)
  // Moving on to Interview asks about an invite; moving back, about what was already sent.
  const [asking, setAsking] = useState<
    | { kind: 'invite'; target: CandidateTarget; stage: PipelineStage }
    | {
        kind: 'back'
        target: CandidateTarget
        stage: PipelineStage
        questions: MoveBackQuestions
      }
    | null
  >(null)
  // A re-engaged candidate being written to.
  const [followUp, setFollowUp] = useState<{
    target: CandidateTarget
    stage: PipelineStage
    /** Why they were disqualified: moving them back clears it. */
    reason: string
    onUndo: (() => void) | undefined
  } | null>(null)
  const mailbox = useMailbox()
  const [toast, setOwnToast] = useState<JobToastState | null>(null)
  const setToast = over?.onToast ?? setOwnToast

  const job = useJob(jobId)
  const members = useJobMembers(jobId)
  const people = usePeople()
  const me = useHiringMe()
  const stars = useStarred(me.data?.user_id)
  const stageList = useStages(jobId)
  const stages = useMemo<PipelineStage[]>(() => stageList.data ?? [], [stageList.data])
  const tags = useTags()
  const reasons = useDisqualificationReasons()
  // Figma's reasons, and any the server sends that they don't cover.
  const reasonList = useMemo(() => withCatalog(reasons.data), [reasons.data])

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

  // Who the menu is on. Found in the list, not by opening them: that would mark them as read.
  const menu = over?.menu ?? null
  const found = useApplications(jobId, { q: menu?.email ?? '' }, menu !== null)
  const menuRow = found.data?.pages
    .flatMap((page) => page.items)
    .find((row) => row.id === menu?.appId)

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
    for (const page of [...(applications.data?.pages ?? []), ...(found.data?.pages ?? [])])
      for (const row of page.items) known.current.set(row.id, row)
  }, [applications.data, found.data, listShown])

  const dismissToast = useCallback(() => setToast(null), [setToast])
  const reportError = useCallback(
    (cause: unknown) =>
      setToast({
        id: Date.now(),
        kind: 'error',
        message: apiMessage(cause, 'That did not go through. Try again.'),
      }),
    [setToast],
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
    (appId: string, panelTab?: PanelTab, action?: 'compose' | 'schedule') => {
      setOpenTab(panelTab)
      setOpenAction(action)
      setRestoredDraft(null)
      setOpenId(appId)
      setPanelFull(readPanelView().full)
      setPanelOpen(true)
      over?.onGo({ jobId, applicationId: appId })
    },
    [over, jobId],
  )
  // Over the Candidates page its address says who is open. What was opened here
  // (an Undo, say) is already on its way there.
  const [asked, setAsked] = useState(openAppId)
  if (over && asked !== openAppId) {
    setAsked(openAppId)
    if (openAppId === null) setPanelOpen(false)
    else if (openAppId !== openId || !panelOpen) {
      setOpenTab(undefined)
      setOpenAction(undefined)
      setOpenId(openAppId)
      setPanelOpen(true)
    }
  }
  const queryClient = useQueryClient()
  const router = useRouter()
  const closeCandidate = useCallback(() => {
    setPanelOpen(false)
    over?.onClose()
    // Reading a record opens it on the server, so its row is no longer New.
    // The list reloads now rather than on opening, which under the New filter
    // would take the row away from the panel's arrows.
    const read = rows.some(
      (row) => row.isNew && queryClient.getQueryData(queryKeys.application(jobId, row.id)),
    )
    if (read)
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.applications(jobId), 'list'] })
  }, [queryClient, jobId, rows, over])
  /** Their contract's page. Opened over the Candidates page, it closes back to it. */
  function toContract(appId: string, send = false): string {
    const query = new URLSearchParams(over ? fromCandidates(window.location.search) : undefined)
    if (send) query.set('send', '1')
    return `${contractPath(jobId, appId)}${query.size > 0 ? `?${query.toString()}` : ''}`
  }
  /** Another of their applications, in place of this one. */
  function openApplication(to: ApplicationRef): void {
    if (over) over.onGo(to, true)
    else router.replace(applicantsHref(to, window.location.search))
  }
  const stepTo = (to: ApplicationRef | undefined) => to && (() => leaveNotes(() => over?.onGo(to)))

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

  const move = useMoveApplicationStage(jobId)
  const disqualify = useDisqualifyApplication(jobId)
  const bulk = useBulkMoveStage(jobId)
  const follow = useFollowApplication(jobId)
  const cancelBulk = useCancelBulkEmail(jobId)
  const createStage = useCreateStage(jobId)
  const leaveJob = useLeaveJob(jobId)
  const copyToJob = useCopyToJob(jobId)
  const removeCopy = useRemoveCopy()
  const [deleting, setDeleting] = useState<CandidateTarget | null>(null)
  // Disqualify asks for a reason: for one candidate, or for every ticked one.
  const [disqualifyTarget, setDisqualifyTarget] = useState<CandidateTarget | Applicant[] | null>(
    null,
  )
  // A move shows at once and can be followed by another; Disqualify and bulk
  // moves wait for the server, which may refuse some.
  const saving = disqualify.isPending || bulk.isPending
  const disqualifiedStage = stageOfKind(stages, 'disqualified')

  function done(message: string, onUndo?: () => void): void {
    setToast({ id: Date.now(), kind: 'done', message, onUndo })
  }

  /**
   * A stage picked for one candidate, from any menu or by dropping their card.
   * It moves at once unless there is something to ask first (Figma
   * 11747:1028505): a reason, an offer, an invite, or what a move back leaves
   * behind.
   */
  function pickStage(target: CandidateTarget, stage: PipelineStage): void {
    if (!canDecide) return
    // The menus have it disabled; a dropped card gets here.
    if (target.status === 'hired' && !isAdmin) {
      setToast({
        id: Date.now(),
        kind: 'info',
        message: 'Only an admin can move someone back from Hired',
      })
      return
    }
    if (stage.kind === 'disqualified') {
      setDisqualifyTarget(target)
      return
    }
    if (target.status === 'rejected') {
      setAsking({ kind: 'back', target, stage, questions: { interviews: [] } })
      return
    }
    if (movesBack(stages, target.stageId, stage)) {
      void askBeforeMovingBack(target, stage)
      return
    }
    if (stage.kind === 'offer') {
      setOfferTarget({ target, stage })
      return
    }
    if (stage.kind === 'interview' && !skipsInvite(me.data?.user_id, jobId)) {
      setAsking({ kind: 'invite', target, stage })
      return
    }
    void moveTo(target, stage)
  }

  /** Reads their offers and interviews as they are now, and asks about any the move leaves behind. */
  async function askBeforeMovingBack(target: CandidateTarget, stage: PipelineStage): Promise<void> {
    const { id: appId, status } = target
    try {
      const [offers, interviews] = await Promise.all([
        isBefore(stages, stage, 'offer')
          ? queryClient.fetchQuery({
              queryKey: queryKeys.offers(jobId, appId),
              queryFn: () => requests.getApplicationOffers(jobId, appId),
            })
          : [],
        isBefore(stages, stage, 'interview')
          ? queryClient.fetchQuery({
              queryKey: queryKeys.interviews(jobId, appId),
              queryFn: () => requests.getApplicationInterviews(jobId, appId),
            })
          : [],
      ])
      const questions = moveBackQuestions({
        stages,
        to: stage,
        status,
        offers,
        interviews,
        now: Date.now(),
      })
      if (questions.offer || questions.interviews.length > 0)
        setAsking({ kind: 'back', target, stage, questions })
      else await moveTo(target, stage)
    } catch (cause) {
      // Not moved: they may have an offer out that nobody was asked about.
      reportError(cause)
    }
  }

  /**
   * Moves one candidate, after whatever the dialogs decided. `then` opens the
   * offer or the interview form on them.
   * The toast says it in words, "Sofia moved to Interview", with Undo;
   * Undo then says "Sofia moved back to Shortlisted". Every move has it (the
   * user's call, 26 Dec), and so do Figma's toasts (11747:1028632).
   */
  async function moveTo(
    target: CandidateTarget,
    stage: PipelineStage,
    { then, decision }: { then?: 'offer' | 'schedule'; decision?: MoveBackDecision } = {},
  ): Promise<{ onUndo: (() => void) | undefined } | null> {
    setOfferTarget(null)
    setAsking(null)
    const appId = target.id
    const was = await disqualificationOf(target)
    const name = firstName(target.name)
    // What can't be taken back, and what went wrong beside the move itself.
    const went: string[] = []
    const missed: string[] = []
    const write = (email: MessageBody) =>
      requests.sendApplicationEmail(jobId, appId, email).catch(() => {
        missed.push('the email wasn’t sent')
      })
    try {
      if (decision?.withdraw) {
        const { offerId, reason, note, email } = decision.withdraw
        await requests.withdrawOffer(jobId, appId, offerId)
        went.push('The offer was withdrawn.')
        await Promise.all([
          write(email),
          requests
            .addApplicationNote(jobId, appId, {
              body: withdrawalNote(reason, note),
              visibility: 'everyone',
              mentions: [],
              attachmentIds: [],
              full: false,
            })
            .catch(() => {
              missed.push('the reason wasn’t saved')
            }),
        ])
      }
      for (const id of decision?.cancelInterviews ?? []) {
        await requests.closeInterview(jobId, appId, id, 'cancel', { notify: true })
        went.push('An interview was cancelled.')
      }
      await move.mutateAsync({
        appId,
        stage_id: stage.id,
        ...(decision?.keepEmail ? { keep_email: true } : {}),
      })
      // Only once they are back: the server doesn't write to someone disqualified.
      if (decision?.email) await write(decision.email)
      // After the move, so one that is refused doesn't lose the email.
      const cancelled = decision?.cancelEmail
      if (cancelled)
        await requests.cancelApplicationEmail(jobId, appId, cancelled.id).then(
          () => {
            was.email = cancelled
          },
          () => {
            missed.push('the scheduled email wasn’t cancelled')
          },
        )
    } catch (cause) {
      if (went.length === 0) reportError(cause)
      else
        setToast({
          id: Date.now(),
          kind: 'error',
          message: `${name} wasn’t moved to ${stage.name}`,
          detail: [...new Set(went), apiMessage(cause, 'Try the move again.')].join(' '),
        })
      return null
    } finally {
      if (decision) void queryClient.invalidateQueries({ queryKey: queryKeys.applications(jobId) })
    }
    const moved = `${name} moved to ${stage.name}`
    const onUndo = undoOf(target, stage, was)
    if (stage.kind === 'offer' && then !== 'offer') {
      // Figma 11311:255309: their tab, and a last chance to send it.
      setTab(stage.id)
      setToast({
        id: Date.now(),
        kind: 'done',
        message: moved,
        detail: `Offer not sent yet. Send it now, or any time from ${name}’s profile.`,
        onUndo,
        action: { label: 'Cancel', onClick: () => undefined },
        primaryAction: { label: 'Send offer', onClick: () => void openContract(target) },
      })
      return { onUndo }
    }
    setToast({
      id: Date.now(),
      kind: missed.length > 0 ? 'error' : 'done',
      message: missed.length > 0 ? `${moved}, but ${missed.join(' and ')}` : moved,
      onUndo,
    })
    if (then === 'offer') void openContract(target)
    else if (then) openCandidate(appId, 'communications', then)
    return { onUndo }
  }

  /** Their contract's page; with none open yet, the offer's terms come first (Figma 11311:255043). */
  async function openContract(
    target: CandidateTarget,
    { send = false, view = false }: ContractOptions = {},
  ): Promise<void> {
    try {
      const contracts = await queryClient.fetchQuery({
        queryKey: queryKeys.contracts(jobId, target.id),
        queryFn: () => requests.getContracts(jobId, target.id),
      })
      const current = currentContract(contracts)
      if (current && (view || !['declined', 'withdrawn', 'expired'].includes(current.status)))
        router.push(toContract(target.id, send))
      else setOffering(target)
    } catch (cause) {
      reportError(cause)
    }
  }

  /**
   * Re-engage (Figma 11311:249972 and 11311:249973): moves them back at once,
   * then opens the follow-up email if it was asked for.
   */
  async function reengage(
    target: CandidateTarget,
    stage: PipelineStage,
    { cancelEmail, keepEmail, followUp, reason }: ReengageChoice & { reason: string },
  ): Promise<void> {
    const back = await moveTo(target, stage, {
      decision: { cancelInterviews: [], cancelEmail, keepEmail },
    })
    if (back && followUp) setFollowUp({ target, stage, reason, onUndo: back.onUndo })
  }

  /** The move's toast again, once the follow-up email is sent or left. */
  function endFollowUp(sent: boolean): void {
    if (!followUp) return
    const { target, stage, onUndo } = followUp
    setFollowUp(null)
    const moved = `${firstName(target.name)} moved to ${stage.name}`
    setToast({
      id: Date.now(),
      kind: 'done',
      message: sent ? `${moved} and follow-up email sent` : moved,
      onUndo,
    })
  }

  /**
   * Takes one candidate back to the stage they were in. What went out with the
   * move (an email, a withdrawn offer) stays as it is. Someone who was
   * disqualified is again at once, for the same reason and with no new email
   * (the user's call, 30 Dec); a scheduled one that was stopped is put back.
   */
  function undoOf(
    target: CandidateTarget,
    stage: PipelineStage,
    was: Disqualification = {},
  ): (() => void) | undefined {
    const from = findStage(stages, target.stageId)
    if (!from) return undefined
    if (from.kind === 'disqualified') return () => void disqualifyAgain(target, from, was)
    return () => {
      move
        .mutateAsync({
          appId: target.id,
          stage_id: from.id,
          // Back in Hired as if nothing happened: no second email about it.
          ...(from.kind === 'hired' ? { notify: false } : {}),
        })
        .then(() => done(`${firstName(target.name)} moved back to ${from.name}`))
        .catch(reportError)
    }
  }

  /** Why someone was disqualified, read before a move clears it. Empty for anyone else. */
  async function disqualificationOf(target: CandidateTarget): Promise<Disqualification> {
    if (findStage(stages, target.stageId)?.kind !== 'disqualified') return {}
    try {
      const record = await queryClient.fetchQuery({
        queryKey: queryKeys.application(jobId, target.id),
        queryFn: () => requests.getApplication(jobId, target.id),
        // As the panel has it: reading it again is logged as opening it.
        staleTime: Infinity,
      })
      return {
        reason: record.disqualifyReason || undefined,
        note: record.statusNote || undefined,
      }
    } catch {
      // They can still be moved; Undo then says what the server makes of it.
      return {}
    }
  }

  /** Undo of moving a disqualified candidate back. */
  async function disqualifyAgain(
    target: CandidateTarget,
    stage: PipelineStage,
    { reason, note, email }: Disqualification,
  ): Promise<void> {
    // A follow-up being written is about the move this takes back.
    setFollowUp(null)
    const appId = target.id
    try {
      await move.mutateAsync({ appId, stage_id: stage.id, reason, note, notify: false })
    } catch (cause) {
      reportError(cause)
      return
    }
    const back = `${firstName(target.name)} moved back to ${stage.name}`
    if (!email) {
      done(back)
      return
    }
    try {
      // Its files went with it, so one that had any can't come back whole.
      if (email.attachments.length > 0) throw new Error('attachments')
      await requests.sendApplicationEmail(jobId, appId, bodyOf(email))
      done(back)
    } catch {
      setToast({
        id: Date.now(),
        kind: 'error',
        message: back,
        detail: 'Their scheduled email couldn’t be put back. Write it again from Communications.',
      })
    } finally {
      void queryClient.invalidateQueries({ queryKey: queryKeys.emails(jobId, appId) })
    }
  }

  /**
   * Disqualifies with the chosen reason. Undo is not in the API yet: a
   * disqualified candidate is final there, so it answers with an error.
   */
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
        message: decision.message ?? decision.messages?.get(target.id),
        notify: decision.sendEmail,
      },
      {
        onSuccess: () =>
          setToast({
            id: Date.now(),
            kind: 'done',
            // Figma 11311:251231: "Sofia Disqualified".
            message: `${firstName(target.name)} Disqualified`,
            onUndo: undoOf(target, disqualifiedStage),
          }),
        onError: reportError,
      },
    )
  }

  /** Moves every ticked candidate. The server answers for each, so some may be refused. */
  function moveChecked(
    stage: PipelineStage,
    decision?: DisqualifyDecision,
    ids: string[] = [...checked],
  ): void {
    // Where each was, for Undo.
    const before = new Map(checkedRows().map((row) => [row.id, row.stageId]))
    setDisqualifyTarget(null)
    bulk.mutate(
      {
        application_ids: ids,
        stage_id: stage.id,
        reason: decision?.reason,
        note: decision?.note || undefined,
        messages: decision?.messages,
        notify: decision?.sendEmail,
      },
      {
        onSuccess: (results) => {
          const refused = results.filter((item) => !item.ok).length
          const back = results.flatMap(({ ok, applicationId: id }) => {
            const from = before.get(id)
            return ok && from && from !== stage.id ? [{ id, from }] : []
          })
          const onUndo = back.length > 0 ? () => void moveCheckedBack(back) : undefined
          clearChecked()
          if (refused === 0) {
            setToast({
              id: Date.now(),
              kind: 'done',
              message: `${howMany(ids.length)} moved to ${stage.name}`,
              onUndo,
            })
            return
          }
          const moved = ids.length - refused
          setToast({
            id: Date.now(),
            kind: 'error',
            message: `${refused} of ${ids.length} candidates couldn’t be moved`,
            detail: `${moved === 0 ? 'None' : `The other ${moved}`} moved to ${stage.name}. Flagged and ended applications stay where they are.`,
            onUndo,
          })
        },
        onError: reportError,
      },
    )
  }

  /** Undo of a group move: each one back to the stage they were in, a request per stage. */
  async function moveCheckedBack(
    moved: ReadonlyArray<{ id: string; from: string }>,
  ): Promise<void> {
    const groups = new Map<string, string[]>()
    for (const { id, from } of moved) groups.set(from, [...(groups.get(from) ?? []), id])
    let back = 0
    let cause: unknown
    for (const [stageId, ids] of groups) {
      try {
        const kind = findStage(stages, stageId)?.kind
        const results = await bulk.mutateAsync({
          application_ids: ids,
          stage_id: stageId,
          // They were told the first time: Undo doesn't email a decision again.
          notify: kind === 'hired' || kind === 'disqualified' ? false : undefined,
        })
        back += results.filter((item) => item.ok).length
      } catch (error) {
        cause = error
      }
    }
    if (back === moved.length) {
      done(`${howMany(back)} moved back`)
      return
    }
    setToast({
      id: Date.now(),
      kind: 'error',
      message: `${moved.length - back} of ${moved.length} candidates couldn’t be moved back`,
      detail: cause
        ? apiMessage(cause, 'Try moving them from the list.')
        : 'Hired and disqualified candidates stay where they are.',
    })
  }

  /** Left out of a group email or decision: the count in the bar follows. */
  function untick(id: string): void {
    setChecked((current) => new Set([...current].filter((item) => item !== id)))
  }

  /** The rows of everyone ticked, shown or not. */
  function checkedRows(): Applicant[] {
    return [...checked].flatMap((id) => known.current.get(id) ?? [])
  }

  /** Asks for a reason for everyone ticked who isn't disqualified already. */
  function disqualifyChecked(): void {
    const rows = checkedRows().filter((row) => row.stageId !== disqualifiedStage?.id)
    if (rows.length > 0) setDisqualifyTarget(rows)
    else setToast({ id: Date.now(), kind: 'info', message: 'They’re already disqualified' })
  }

  function pickBulkStage(stage: PipelineStage): void {
    if (stage.kind === 'disqualified') disqualifyChecked()
    else moveChecked(stage)
  }

  /** Ticks or picks a candidate; `range` runs from the last one, in `order` (on-screen order). */
  function check(order: ReadonlyArray<string>, id: string, range: boolean): void {
    const next = nextSelection(order, checked, lastChecked.current, id, range)
    setChecked(next.selected)
    lastChecked.current = next.anchor
  }

  /** Everyone in the list, from every page, or null if it changed or didn't load. */
  async function loadEveryone(): Promise<Applicant[] | null> {
    let { data, hasNextPage: more } = applications
    while (more) {
      const next = await fetchNextPage({ cancelRefetch: false })
      if (listNow.current !== listShown) return null
      if (next.isError) {
        reportError(next.error)
        return null
      }
      data = next.data
      more = next.hasNextPage
    }
    return (data?.pages ?? [])
      .flatMap((page) => page.items)
      .filter((row) => passesOnPage(row, filters, stars.ids))
  }

  /** Ticks everyone in a grid column, on top of what was ticked, as on the jobs board. */
  async function selectColumn(stage: PipelineStage): Promise<void> {
    const everyone = await loadEveryone()
    if (!everyone) return
    const ids = everyone.filter((row) => row.stageId === stage.id).map((row) => row.id)
    setChecked((current) => new Set([...current, ...ids]))
    lastChecked.current = null
  }

  /**
   * Writes to everyone in a grid column. They are ticked in place of whoever
   * was, so the cards show who it goes to and a name taken out is unticked.
   */
  async function emailColumn(stage: PipelineStage): Promise<void> {
    const everyone = await loadEveryone()
    if (!everyone) return
    const column = everyone.filter((row) => row.stageId === stage.id)
    if (column.length === 0) return
    setChecked(new Set(column.map((row) => row.id)))
    lastChecked.current = null
    setEmailing(sortApplicants(column, sort, stages))
  }

  /** The server makes the file, so it can check who may have it and keep a record. */
  function exportToFile(ids: string[], format: ExportFormat): void {
    setToast({ id: Date.now(), kind: 'progress', message: 'Exporting selection' })
    void requests.exportApplications(jobId, ids, format).then(
      (file) => {
        download(
          `candidates.${format}`,
          // Excel only reads accents rightly after this mark, and fetch drops one the server sends.
          format === 'csv' ? `\uFEFF${file}` : file,
          format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json',
        )
        done('Selection exported')
      },
      (cause: unknown) =>
        setToast({
          id: Date.now(),
          kind: 'error',
          message: 'Export failed',
          detail: apiMessage(cause),
        }),
    )
  }

  async function askToExport(stage: PipelineStage): Promise<void> {
    const everyone = await loadEveryone()
    if (!everyone) return
    const column = everyone.filter((row) => row.stageId === stage.id)
    setExporting({ stage, rows: sortApplicants(column, sort, stages) })
  }

  /** Ticks a group of the list, in place of what was ticked. Loads every page first. */
  async function selectGroup(group: SelectGroup): Promise<void> {
    if (group === 'none') return clearChecked()
    const everyone = await loadEveryone()
    if (!everyone) return
    const wanted = (row: Applicant): boolean =>
      group === 'all' ||
      (group === 'new' && row.isNew) ||
      (group === 'starred' && stars.ids.has(row.id)) ||
      (group === 'followed' && row.followed)
    const ids = everyone.filter(wanted).map((row) => row.id)
    lastChecked.current = null
    setChecked(new Set(ids))
    setTicked({ group, ids: new Set(ids) })
    // The bar goes when nobody is ticked, so say why.
    if (ids.length === 0)
      setToast({ id: Date.now(), kind: 'info', message: 'No candidates to select' })
  }

  const howMany = (count: number): string => `${count} candidate${count === 1 ? '' : 's'}`

  // Following, starring and Undo for both: Figma only has "Following Sofia"
  // (11311:249929). The rest is not in Figma: every change to a candidate can
  // be undone (the user's call, 30 Dec).

  /** Follows or unfollows each one, and answers with who changed and what went wrong. */
  async function setFollowed(
    ids: ReadonlyArray<string>,
    next: boolean,
  ): Promise<{ changed: string[]; cause?: unknown }> {
    const results = await Promise.allSettled(
      ids.map((appId) => follow.mutateAsync({ appId, follow: next })),
    )
    return {
      changed: ids.filter((_, index) => results[index]?.status === 'fulfilled'),
      cause: results.find((result) => result.status === 'rejected')?.reason,
    }
  }

  /** The Undo for those who changed, or none when nobody did. */
  function undoFollow(changed: ReadonlyArray<string>, next: boolean): (() => void) | undefined {
    if (changed.length === 0) return undefined
    return () =>
      void setFollowed(changed, !next).then(({ cause }) => {
        if (cause) reportError(cause)
      })
  }

  /** Follows or unfollows everyone ticked; they stay ticked. */
  async function followChecked(next: boolean): Promise<void> {
    const count = checked.size
    const ids = [...checked].filter((id) => known.current.get(id)?.followed !== next)
    const { changed, cause } = await setFollowed(ids, next)
    const onUndo = undoFollow(changed, next)
    if (cause)
      setToast({
        id: Date.now(),
        kind: 'error',
        message: apiMessage(cause, 'That did not go through. Try again.'),
        onUndo,
      })
    else done(`${next ? 'Following' : 'Unfollowed'} ${howMany(count)}`, onUndo)
  }

  function starChecked(next: boolean): void {
    const changed = [...checked].filter((id) => stars.ids.has(id) !== next)
    for (const id of changed) stars.setStarred(id, next)
    done(
      next ? `Starred ${howMany(checked.size)}` : `Star removed from ${howMany(checked.size)}`,
      () => changed.forEach((id) => stars.setStarred(id, !next)),
    )
  }

  function toggleStar(appId: string, next: boolean): void {
    stars.setStarred(appId, next)
    const name = shortName(appId)
    done(next ? `Starred ${name}` : `Star removed from ${name}`, () =>
      stars.setStarred(appId, !next),
    )
  }

  function shortName(appId: string): string {
    return firstName(known.current.get(appId)?.name ?? '') || 'this candidate'
  }

  async function toggleFollow(appId: string, next: boolean): Promise<void> {
    const { changed, cause } = await setFollowed([appId], next)
    if (cause) reportError(cause)
    else done(`${next ? 'Following' : 'Unfollowed'} ${shortName(appId)}`, undoFollow(changed, next))
  }

  // Undo of a scheduled group email needs to know if another is being written.
  const emailingNow = useRef(emailing)
  useEffect(() => {
    emailingNow.current = emailing
  }, [emailing])

  /**
   * Undo of a scheduled group email: stops them all, and opens it again as it
   * was written, unless another has been started. Not in Figma.
   */
  function unscheduleGroup(rows: ReadonlyArray<Applicant>, scheduled: ScheduledBulkEmail): void {
    cancelBulk.mutate(scheduled.emails, {
      onSuccess: (gone) => {
        const back = rows.filter((row) => !gone.includes(row.id))
        if (back.length > 0 && !emailingNow.current) {
          setKeptEmail(scheduled.kept)
          setEmailing(back)
        }
        if (gone.length > 0)
          setToast({
            id: Date.now(),
            kind: 'error',
            message: `${gone.length} of ${rows.length} emails couldn’t be stopped`,
            detail: 'They may have gone already.',
          })
        else if (emailingNow.current)
          done(`${rows.length} scheduled email${rows.length === 1 ? '' : 's'} cancelled`)
      },
      onError: reportError,
    })
  }

  /** They are no longer in this job: out of the panel and the selection. */
  function letGo(appId: string): void {
    untick(appId)
    over?.onGone(appId)
    // Whatever was being written about them went with them.
    noteDrafts.current = NO_DRAFTS
    if (openId === appId) closeCandidate()
  }

  /** Move to job, from the panel's ··· menu. Undo puts them back in the stage they were in. */
  function changeJob({ id: appId, name }: CandidateTarget, to: TargetJob): void {
    leaveJob.mutate(
      { kind: 'move', appId, toJobId: to.id },
      {
        onSuccess: () => {
          letGo(appId)
          done(`${firstName(name)} moved to ${to.title}`, () =>
            leaveJob.mutate(
              { kind: 'moveBack', appId, toJobId: to.id },
              {
                onSuccess: () => done(`${firstName(name)} moved back to ${job.data?.title ?? ''}`),
                onError: reportError,
              },
            ),
          )
        },
        onError: reportError,
      },
    )
  }

  /** Copy to job: they stay here, and Undo takes the copy out of the other job. */
  function copyCandidate({ id: appId, name }: CandidateTarget, to: TargetJob): void {
    copyToJob.mutate(
      { appId, toJobId: to.id },
      {
        onSuccess: (copyId) =>
          done(`${firstName(name)} copied to ${to.title}`, () =>
            removeCopy.mutate(
              { copyId, toJobId: to.id },
              {
                onSuccess: () => done(`${firstName(name)} removed from ${to.title}`),
                onError: reportError,
              },
            ),
          ),
        onError: reportError,
      },
    )
  }

  function deleteCandidate({ id: appId, name }: CandidateTarget): void {
    leaveJob.mutate(
      { kind: 'delete', appId },
      {
        onSuccess: () => {
          setDeleting(null)
          letGo(appId)
          done(`${firstName(name)} deleted`, () =>
            leaveJob.mutate(
              { kind: 'restore', appId },
              { onSuccess: () => done(`${firstName(name)} restored`), onError: reportError },
            ),
          )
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
        const name = firstName(
          (known.current.get(appId) ?? rows.find((row) => row.id === appId))?.name ?? '',
        )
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
  const isAdmin = me.data?.permissions?.includes('job.manage_any') ?? false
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
  // Someone ticked but hidden by a search may be anywhere, and may not be followed.
  const allShown = checkedShown.length === checked.size
  // As for one candidate: every stage but the one they are all in.
  const bulkOptions = stages
    .filter((stage) => !allShown || checkedShown.some((row) => row.stageId !== stage.id))
    .map((stage) => ({ stage, enabled: canDecide && !bulk.isPending }))
  const allDisqualified =
    allShown && checkedShown.every((row) => row.stageId === disqualifiedStage?.id)
  const allFollowed = allShown && checkedShown.every((row) => row.followed)
  // The selection's count and actions: over the table's header row, or in
  // the grid's search row (the grid has no header row; see BulkBar).
  const bulkBar =
    checked.size > 0 ? (
      <BulkBar
        count={checked.size}
        group={ticked && [...checked].every((id) => ticked.ids.has(id)) ? ticked.group : undefined}
        options={bulkOptions}
        pending={bulk.isPending}
        disabled={!canDecide}
        onPick={pickBulkStage}
        onClear={clearChecked}
        onSelect={(group) => void selectGroup(group)}
        onEmail={() => setEmailing(checkedRows())}
        onDisqualify={allDisqualified ? undefined : disqualifyChecked}
        allFollowed={allFollowed}
        onFollow={(next) => void followChecked(next)}
        allStarred={[...checked].every((id) => stars.ids.has(id))}
        onStar={stars.ready ? starChecked : undefined}
        place={layout === 'grid' ? 'toolbar' : 'header'}
      />
    ) : undefined

  return (
    <div className={over ? 'contents' : 'relative flex min-h-0 flex-1 flex-col'}>
      {over ? null : (
        <>
          <CandidatesTopBar title={view?.title ?? ''} total={total} backHref={backHref} />
          {/* `relative` keeps the rows' sr-only labels (absolutely placed) inside this
          scroller. Without it they stretch the page behind the list, which then
          scrolls on into a blank gap. No bounce at the ends (overscroll-none):
          it drags the pinned toolbar and titles along after a fast scroll. */}
          <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-none">
            {/* Figma 10670:729414: 40px top, 32px sides and bottom, 20px between rows. */}
            <section className="flex flex-col gap-[20px] px-[32px] pt-[40px] pb-[32px]">
              <JobHeader
                loading={job.isPending}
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
                <p className="px-[32px] text-body-s text-text-secondary">
                  No applications here yet.
                </p>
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
                        onSelectColumn={(stage) => void selectColumn(stage)}
                        onEmailColumn={canDecide ? (stage) => void emailColumn(stage) : undefined}
                        onExportColumn={
                          canExportCandidates(me.data?.permissions)
                            ? (stage) => void askToExport(stage)
                            : undefined
                        }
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
                      onContract={(row) => void openContract(targetOfRow(row))}
                      onToggleFollow={(row) => void toggleFollow(row.id, !row.followed)}
                      onDownloadCv={(row) => downloadCv(row.id)}
                      canDecide={canDecide}
                      isAdmin={isAdmin}
                      menuGroup={
                        checked.size > 1
                          ? {
                              count: checked.size,
                              options: bulkOptions,
                              allFollowed,
                              onPick: pickBulkStage,
                              onEmail: () => setEmailing(checkedRows()),
                              onFollow: (next) => void followChecked(next),
                            }
                          : undefined
                      }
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
        </>
      )}

      {over && menu?.open ? (
        <CandidateRowMenu
          key={menu.id}
          pointer={{ ...menu, onClose: over.onMenuClose }}
          loading={!menuRow || !stageList.data}
          row={menuRow ?? { ...NO_APPLICANT, id: menu.appId, name: menu.name, email: menu.email }}
          stages={stages}
          onView={() => openCandidate(menu.appId)}
          onContract={menuRow && (() => void openContract(targetOfRow(menuRow)))}
          onPick={(stage) => menuRow && pickStage(targetOfRow(menuRow), stage)}
          onAddStage={canDecide ? () => setAddingStage(true) : undefined}
          onAddNote={() => openCandidate(menu.appId, 'notes')}
          onCompose={() => openCandidate(menu.appId, 'communications', 'compose')}
          onSchedule={() => openCandidate(menu.appId, 'communications', 'schedule')}
          onToggleFollow={() => menuRow && void toggleFollow(menuRow.id, !menuRow.followed)}
          onDownloadCv={() => downloadCv(menu.appId)}
          canDecide={canDecide && menuRow !== undefined && stageList.data !== undefined}
          isAdmin={isAdmin}
        />
      ) : null}
      {panelMounted && openId && !over?.away ? (
        <PanelFrame
          open={panelOpen}
          full={over?.full ?? panelFull}
          still={over?.still}
          onClose={() => leaveNotes(closeCandidate)}
        >
          <CandidatePanel
            active={panelOpen}
            full={over?.full ?? panelFull}
            onFullChange={(full) => {
              if (over) {
                over.onFullChange(full)
                return
              }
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
            reasons={reasonList}
            initialTab={openTab}
            initialAction={openAction}
            jobTitle={view?.title ?? ''}
            onNotify={done}
            onToast={(next) => setToast({ ...next, id: Date.now() })}
            onOpen={(id) => leaveNotes(() => openCandidate(id))}
            walk={
              over && {
                position: over.walk.position,
                total: over.walk.total,
                onPrevious: stepTo(over.walk.previous),
                onNext: stepTo(over.walk.next),
              }
            }
            onOpenApplication={(application) => leaveNotes(() => openApplication(application))}
            onClose={() => leaveNotes(closeCandidate)}
            onError={reportError}
            pending={saving}
            canDecide={canDecide}
            isAdmin={isAdmin}
            canCreateTags={isAdmin}
            onPick={pickStage}
            onDisqualify={disqualifyCandidate}
            onReengage={(target, stage, choice) => void reengage(target, stage, choice)}
            onToggleFollow={(id, next) => void toggleFollow(id, next)}
            starred={stars.ids.has(openId)}
            onToggleStar={stars.ready ? toggleStar : undefined}
            onDownloadCv={downloadCv}
            // A note being written about them asks first.
            onChangeJob={(target, to) => leaveNotes(() => changeJob(target, to))}
            onAddStage={canDecide ? () => setAddingStage(true) : undefined}
            onCopyToJob={copyCandidate}
            onContract={(target, options) => leaveNotes(() => void openContract(target, options))}
            onDelete={setDeleting}
          />
        </PanelFrame>
      ) : null}
      {deleting ? (
        <DeleteCandidateDialog
          name={deleting.name}
          canDisqualify={disqualifyPlan(deleting.status, deleting.canDecide) !== null}
          pending={leaveJob.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => deleteCandidate(deleting)}
        />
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
          pending={saving}
          onCancel={() => setDisqualifyTarget(null)}
          onToast={(next) => setToast({ ...next, id: Date.now() })}
          onConfirm={(decision) => {
            if (Array.isArray(disqualifyTarget)) {
              if (disqualifiedStage)
                moveChecked(
                  disqualifiedStage,
                  decision,
                  disqualifyTarget.map((row) => row.id),
                )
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
            const to = emailing
            const count = emailing.length
            const sent = new Set(emailing.map((row) => row.id))
            setEmailing(null)
            setKeptEmail(undefined)
            // Anyone ticked while it was being written stays ticked.
            setChecked((current) => new Set([...current].filter((id) => !sent.has(id))))
            const emails = `${count} email${count === 1 ? '' : 's'}`
            if (scheduled)
              done(`${emails} scheduled for ${scheduled.time}`, () =>
                unscheduleGroup(to, scheduled),
              )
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
          onMoveOnly={() => void moveTo(offerTarget.target, offerTarget.stage)}
          onSend={() => void moveTo(offerTarget.target, offerTarget.stage, { then: 'offer' })}
        />
      ) : null}
      {offering ? (
        <OfferDetailsDialog
          jobId={jobId}
          appId={offering.id}
          candidateName={offering.name}
          appliedAt={[...rows, menuRow].find((row) => row?.id === offering.id)?.submittedAt ?? ''}
          onClose={() => setOffering(null)}
          onCreated={() => router.push(toContract(offering.id))}
        />
      ) : null}
      {asking?.kind === 'invite' ? (
        <InterviewInviteDialog
          name={firstName(asking.target.name)}
          stage={asking.stage}
          onClose={() => setAsking(null)}
          onChoose={({ send, dontAsk }) => {
            if (dontAsk) skipInvite(me.data?.user_id, jobId)
            void moveTo(asking.target, asking.stage, { then: send ? 'schedule' : undefined })
          }}
        />
      ) : null}
      {asking?.kind === 'back' ? (
        <MoveBackDialog
          key={`${asking.target.id}:${asking.stage.id}`}
          jobId={jobId}
          candidateName={asking.target.name}
          stage={asking.stage}
          restore={asking.target.status === 'rejected'}
          questions={asking.questions}
          onConfirm={(decision) => void moveTo(asking.target, asking.stage, { decision })}
          onToast={(next) => setToast({ ...next, id: Date.now() })}
          onEditOffer={() => void openContract(asking.target)}
          onClose={() => setAsking(null)}
        />
      ) : null}
      {followUp ? (
        <FollowUpDialog
          jobId={jobId}
          appId={followUp.target.id}
          candidateName={followUp.target.name}
          reason={followUp.reason}
          withCcAndBcc={Boolean(mailbox.data?.canEmail)}
          onSent={() => endFollowUp(true)}
          onClose={() => endFollowUp(false)}
          onToast={(next) => setToast({ ...next, id: Date.now() })}
        />
      ) : null}
      {exporting ? (
        <ExportCandidatesDialog
          count={exporting.rows.length}
          stageName={exporting.stage.name}
          onExport={(format) => {
            const ids = exporting.rows.map((row) => row.id)
            setExporting(null)
            exportToFile(ids, format)
          }}
          onClose={() => setExporting(null)}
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
                // From a candidate's panel, the list behind it stays where it was.
                if (!panelOpen) setTab(stage.id)
                done(`${stage.name} stage added`)
              },
              onError: reportError,
            })
          }
        />
      ) : null}
      {over ? null : <JobToast toast={toast} onDismiss={dismissToast} />}
    </div>
  )
}

export { ApplicationsView }
export type { ApplicationsViewProps, ListMenu, OverList }
