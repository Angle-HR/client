'use client'

import { useEffect, useEffectEvent, useRef, useState, type ReactElement } from 'react'

import { CandidateActivity } from '@/components/applications/candidate-activity'
import { CandidateCommunications } from '@/components/applications/candidate-communications'
import { CandidateMoreMenu } from '@/components/applications/candidate-more-menu'
import { CandidateNotes } from '@/components/applications/candidate-notes'
import {
  CandidateOverview,
  CandidateOverviewLoading,
} from '@/components/applications/candidate-overview'
import { CandidateTags } from '@/components/applications/candidate-tags'
import { ConnectMailboxDialog } from '@/components/applications/connect-mailbox-dialog'
import { DisqualifyPopover } from '@/components/applications/disqualify-popover'
import { EditCandidateDialog } from '@/components/applications/edit-candidate-dialog'
import { MoveToMenu } from '@/components/applications/move-to-menu'
import { PrintProfile } from '@/components/applications/print-profile'
import { ReengageMenu, waitingRejection } from '@/components/applications/reengage-menu'
import { ShortcutsDialog } from '@/components/applications/shortcuts-dialog'
import { StageChip } from '@/components/applications/stage-chip'
import { ApplicationSwitcher } from '@/components/candidates/other-applications'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Avatar, Button, Divider, IconButton, Tabs, TextButton, getInitials } from '@/components/ui'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import { useFocusTrap } from '@/components/ui/shared/use-focus-trap'
import { Skeleton } from '@/components/ui/skeleton'
import { candidateLink } from '@/lib/applications/candidate-link'
import { currentRoleFromAnswers } from '@/lib/applications/contact'
import { PROVIDER_NAMES, needsMailbox } from '@/lib/applications/mailbox'
import { EMPTY_NOTE, NO_DRAFTS, type NoteDrafts } from '@/lib/applications/note-text'
import { keepPanelView, readPanelView, type PanelTab } from '@/lib/applications/panel-view'
import {
  disqualifyPlan,
  findStage,
  firstName,
  moveOptionsFor,
  stageAfter,
  stageChip,
  type CandidateTarget,
} from '@/lib/applications/stages'
import { formatDateTime } from '@/lib/dates'
import { useCancelApplicationEmail, useMailboxActions, useUploadAttachment } from '@/lib/mutations'
import { useApplication, useApplicationEmails, useMailbox } from '@/lib/queries'

import type {
  EmailDraft,
  Forwards,
  RestoredDraft,
} from '@/components/applications/candidate-communications'
import type { TargetJob } from '@/components/applications/candidate-more-menu'
import type { EventTask } from '@/components/applications/events/events-pane'
import type { ReengageChoice } from '@/components/applications/reengage-menu'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { LogTarget } from '@/lib/applications/activity-log'
import type { Applicant } from '@/lib/applications/api'
import type { MailboxProvider } from '@/lib/applications/mailbox'
import type { DisqualifyReason, PipelineStage } from '@/lib/applications/pipeline'
import type { PersonApplication } from '@/lib/candidates/api'
import type { ContractOptions } from '@/lib/contracts/paths'

/** The tabs as the design draws them. Communications waits for the email flow. */
const PANEL_TABS: ReadonlyArray<{ key: PanelTab; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'communications', label: 'Communications' },
  { key: 'notes', label: 'Notes' },
  { key: 'activity', label: 'Activity log' },
]

/**
 * The arrow button last used to walk to another candidate. Each candidate is a
 * new panel, so this lets the same button keep focus. Cleared on close.
 */
let walkedWith: 'Previous candidate' | 'Next candidate' | null = null

/** Inputs nothing is typed in: a ticked box or a picked option doesn't take the letters. */
const NOT_TYPED = new Set(['checkbox', 'radio', 'button', 'submit', 'file', 'range', 'color'])

/** Letters and arrows belong to the field being typed in. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLInputElement) return !NOT_TYPED.has(target.type)
  return target.isContentEditable || ['TEXTAREA', 'SELECT'].includes(target.tagName)
}

/** Whether a menu or dialog other than the panel (or the shortcuts list) has the keys. */
function keysTaken(panel: HTMLElement | null, target: EventTarget | null): boolean {
  const others = [...document.querySelectorAll('[aria-modal="true"]')].some((el) => el !== panel)
  if (others) return true
  const layer =
    target instanceof Element
      ? target.closest('[role="dialog"], [role="listbox"], [role="menu"]')
      : null
  return layer !== null && layer !== panel
}

/** The way through a list other than the job's own. */
interface PanelWalk {
  /** Their place in it, from 1, when it's known. */
  position: number | null
  total: string
  onPrevious?: () => void
  onNext?: () => void
}

interface CandidatePanelProps {
  /** False while the panel slides out: focus is back on the page, and its keys do nothing. */
  active?: boolean
  jobId: string
  appId: string
  /** The loaded rows of the table, which the arrows and the count walk through. */
  rows: Applicant[]
  stages: ReadonlyArray<PipelineStage>
  reasons: ReadonlyArray<DisqualifyReason>
  /** The tab to open on. Left out, the one the panel was last left on. */
  initialTab?: PanelTab
  /** Opens this form at once, from a row's menu. */
  initialAction?: 'compose' | 'schedule'
  /** Filling the window (PanelFrame), and the button that switches it. */
  full: boolean
  onFullChange: (full: boolean) => void
  onOpen: (appId: string) => void
  /** Opened from the Candidates page: the arrows and the count follow its list, not the stage. */
  walk?: PanelWalk | null
  onClose: () => void
  onError: (cause: unknown) => void
  /** A stage or disqualification is being saved. */
  pending: boolean
  /** Whether the signed-in person may move or disqualify this job's applications. */
  canDecide: boolean
  /** Only an admin may move someone back from Hired. */
  isAdmin?: boolean
  /** Whether the person may create company tags. */
  canCreateTags: boolean
  onPick: (target: CandidateTarget, stage: PipelineStage) => void
  onDisqualify: (target: CandidateTarget, decision: { reason: string; note: string }) => void
  /** Moves a disqualified candidate back. `reason` is why they were disqualified, in words. */
  onReengage: (
    target: CandidateTarget,
    stage: PipelineStage,
    choice: ReengageChoice & { reason: string },
  ) => void
  onToggleFollow: (appId: string, follow: boolean) => void
  /** Whether the signed-in person starred this candidate (a star is not a follow). */
  starred: boolean
  /** Stars or unstars them; omitted while there's nowhere to keep a star yet. */
  onToggleStar?: (appId: string, star: boolean) => void
  onDownloadCv: (appId: string) => void
  /** Opens the add-a-stage form; omitted when the person cannot manage stages. */
  onAddStage?: () => void
  /** Moves them to another job, which closes the panel. */
  onChangeJob: (target: CandidateTarget, job: TargetJob) => void
  /** Adds a copy of them to another job, and leaves the panel open. */
  onCopyToJob: (target: CandidateTarget, job: TargetJob) => void
  /** Opens their contract, or asks for an offer's terms first; `view` opens it even when it's over. */
  onContract: (target: CandidateTarget, options?: ContractOptions) => void
  /** Asks before deleting them. */
  onDelete: (target: CandidateTarget) => void
  /** Notes being written when it was last closed, brought back by Undo. */
  initialNotes?: NoteDrafts
  /** An email deleted here before, brought back by Undo; opens with `initialAction` compose. */
  initialDraft?: RestoredDraft
  /** Undo of a deleted email once this panel has gone: opens the candidate again with it. */
  onRestoreDraft?: (draft: RestoredDraft) => void
  /** Told what is being written, so leaving can ask first. */
  onNoteDrafts?: (drafts: NoteDrafts) => void
  /** Opens one of their applications to another job, in place of this one. */
  onOpenApplication?: (application: PersonApplication) => void
  /** The job's title, for an offer's heading. */
  jobTitle: string
  /** Says something went well: a toast. */
  onNotify: (message: string) => void
  /** Any toast, for outcomes with more to say (the mailbox connection's three banners). Falls back to `onNotify`. */
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
}

/** The write-to-the-candidate dialogs the header buttons and the Communications tab open. */
type PanelDialog =
  /** Written in the Emails tab, not a dialog (Figma 10670:730604); `replyTo` is a thread's subject. */
  | ({ kind: 'compose' } & EmailDraft)
  /** Done in the Events tab (Figma 12289:338106). */
  | { kind: 'schedule'; task: EventTask }

/**
 * One candidate over the page: the stage, the actions, and the overview. The
 * arrows walk the loaded candidates in the same stage, and Escape closes it.
 * It is keyed by candidate; the tab stays the same from one to the next
 * (lib/applications/panel-view).
 */
function CandidatePanel({
  jobId,
  appId,
  rows,
  stages,
  reasons,
  initialTab,
  initialAction,
  full,
  onFullChange,
  onOpen,
  walk = null,
  onClose,
  onError,
  pending,
  canDecide,
  isAdmin = false,
  canCreateTags,
  onPick,
  onDisqualify,
  onReengage,
  onToggleFollow,
  starred,
  onToggleStar,
  onDownloadCv,
  onAddStage,
  onChangeJob,
  onCopyToJob,
  onContract,
  onDelete,
  onOpenApplication,
  jobTitle,
  onNotify,
  onToast,
  initialNotes,
  initialDraft,
  onRestoreDraft,
  onNoteDrafts,
  active = true,
}: CandidatePanelProps): ReactElement {
  const application = useApplication(jobId, appId)
  const detail = application.data
  const row = rows.find((item) => item.id === appId)
  const status = detail?.status ?? row?.status
  const stageId = detail?.stageId ?? row?.stageId
  const stage = findStage(stages, stageId)
  const group = stage ? rows.filter((item) => item.stageId === stage.id) : []
  const index = group.findIndex((item) => item.id === appId)
  const previousId = index > 0 ? group[index - 1]?.id : undefined
  const nextId = index >= 0 && index < group.length - 1 ? group[index + 1]?.id : undefined
  const goPrevious = walk ? walk.onPrevious : previousId && (() => onOpen(previousId))
  const goNext = walk ? walk.onNext : nextId && (() => onOpen(nextId))
  // Where they are, for the top line.
  const place = walk
    ? walk.position && { at: walk.position, of: walk.total, in: 'Candidates', after: '' }
    : index >= 0 && stage && { at: index + 1, of: group.length, in: stage.name, after: 'Stage' }

  const panelRef = useRef<HTMLElement>(null)
  // Focus moves into the panel, stays in it, and goes back to the row on close.
  useFocusTrap(panelRef, active, () =>
    walkedWith
      ? panelRef.current?.querySelector<HTMLElement>(`[aria-label="${walkedWith}"]:not([disabled])`)
      : null,
  )
  function close(): void {
    walkedWith = null
    onClose()
  }

  // Email is written in the Communications tab, so Send email opens there.
  const [tab, setTab] = useState<PanelTab>(
    initialAction === 'compose' || initialAction === 'schedule'
      ? 'communications'
      : (initialTab ?? readPanelView().tab),
  )
  // Remembered for the next candidate, and for coming back.
  useEffect(() => keepPanelView({ tab }), [tab])
  /** What the Activity log opened: the note to point out, or the email to show. */
  const [focus, setFocus] = useState<{ noteId?: string; messageId?: string } | null>(null)
  // "Add note" on a row opens the tab ready to write.
  const [drafts, setDrafts] = useState<NoteDrafts>(
    () => initialNotes ?? { ...NO_DRAFTS, fresh: initialTab === 'notes' ? EMPTY_NOTE : null },
  )
  const tellDrafts = useEffectEvent(() => onNoteDrafts?.(drafts))
  useEffect(() => tellDrafts(), [drafts])
  const [moveOpen, setMoveOpen] = useState(false)
  const [disqualifyOpen, setDisqualifyOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [printing, setPrinting] = useState(false)
  // Each N asks for the note's field; it may already be on screen, so it's a count.
  const [noteAsked, setNoteAsked] = useState(0)
  useEffect(() => {
    if (noteAsked === 0) return
    panelRef.current
      ?.querySelector<HTMLElement>('[data-note-field] textarea')
      ?.focus({ preventScroll: false })
  }, [noteAsked])
  const [dialog, setDialog] = useState<PanelDialog | null>(
    initialAction === 'schedule'
      ? { kind: 'schedule', task: { kind: 'form', mode: 'create' } }
      : initialAction
        ? { kind: initialAction, ...(initialAction === 'compose' ? initialDraft : undefined) }
        : null,
  )
  // Figma 10670:730369: once the name has scrolled away under the action bar,
  // it shows in the bar, before the stage chip.
  const scrollerRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLHeadingElement>(null)
  const [nameAway, setNameAway] = useState(false)
  const detailsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = scrollerRef.current
    const target = nameRef.current
    if (!root || !target || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        const top = entry.rootBounds?.top ?? root.getBoundingClientRect().top
        setNameAway(!entry.isIntersecting && entry.boundingClientRect.top < top)
      },
      { root },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [])
  const emails = useApplicationEmails(jobId, appId)
  const whyDisqualified =
    reasons.find((item) => item.code === detail?.disqualifyReason)?.label ?? ''
  const mailbox = useMailbox()
  const mailboxActions = useMailboxActions()
  const cancelEmail = useCancelApplicationEmail(jobId, appId)
  const uploadFile = useUploadAttachment(jobId, appId)
  // Not in the API yet (lib/applications/mailbox.ts): where mailboxes exist,
  // writing to a candidate waits for one, and an interview for its calendar.
  const writing = dialog?.kind === 'compose' || dialog?.kind === 'schedule' ? dialog.kind : null
  const mustConnect =
    writing !== null && needsMailbox(mailbox.data, writing === 'schedule' ? 'schedule' : 'email')
  // Kept here, so an email being forwarded is still there after another tab.
  const [forwards, setForwards] = useState<Forwards>({})
  const writerReady = writing !== null && !mustConnect && !mailbox.isPending

  /**
   * Changes tab. Not in Figma: once the tabs are stuck to the top, the new tab
   * starts at its top, just under them, rather than part way down.
   */
  function selectTab(next: PanelTab, opened: typeof focus = null): void {
    const root = scrollerRef.current
    const details = detailsRef.current
    if (root && details) {
      const under = details.offsetTop + details.offsetHeight
      if (root.scrollTop > under) root.scrollTop = under
    }
    setFocus(opened)
    setTab(next)
  }

  /** Goes to what a line of the Activity log is about. */
  function openLogTarget(target: LogTarget): void {
    if (target.to === 'application') return selectTab('overview')
    if (target.to === 'notes') return selectTab('notes', { noteId: target.noteId })
    keepPanelView({ comms: target.to })
    selectTab('communications', target.to === 'emails' ? { messageId: target.messageId } : null)
  }

  function compose(replyTo?: string): void {
    selectTab('communications')
    setDialog({ kind: 'compose', replyTo })
  }

  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  /** Figma's "Draft deleted · Undo" (10670:735156). Not in Figma: only when something was written. */
  function draftDeleted(draft: RestoredDraft | null): void {
    setDialog(null)
    if (!draft) return
    toast({
      kind: 'done',
      message: 'Draft deleted',
      onUndo: () => bringBack(draft),
    })
  }

  function bringBack(draft: RestoredDraft): void {
    if (!here.current) return onRestoreDraft?.(draft)
    selectTab('communications')
    // Another email may have been started since: that one stays.
    setDialog((current) => (current?.kind === 'compose' ? current : { kind: 'compose', ...draft }))
  }

  /**
   * Undo of a scheduled email (the user's call, 30 Dec; not in Figma): it is
   * stopped, and opens again as it was written. Its files went with it on the
   * server, so they are uploaded again.
   */
  async function unschedule(messageId: string, draft: RestoredDraft): Promise<void> {
    try {
      await cancelEmail.mutateAsync(messageId)
    } catch (cause) {
      return onError(cause)
    }
    const files = await Promise.allSettled(
      draft.kept.files.map(async (item) => {
        if (!item.file) throw new Error('The file is no longer here')
        return { ...item, ...(await uploadFile.mutateAsync({ file: item.file })) }
      }),
    )
    const back = files.flatMap((file) => (file.status === 'fulfilled' ? [file.value] : []))
    bringBack({ ...draft, kept: { ...draft.kept, files: back } })
    if (back.length < files.length)
      toast({
        kind: 'warning',
        message: 'Attach the files again',
        detail: 'Some didn’t come back with the email.',
      })
  }

  /** Events are planned in the Communications tab. */
  function plan(task: EventTask | null): void {
    if (task) selectTab('communications')
    setDialog(task ? { kind: 'schedule', task } : null)
  }

  function toast(next: Omit<JobToastState, 'id'>): void {
    if (onToast) onToast(next)
    else onNotify(next.message)
  }

  function disconnectMailbox(): void {
    mailboxActions.disconnect.mutate(undefined, { onError })
  }

  /** Figma's three outcomes (11311:249833): connected, not connected, not fully connected. */
  function connectMailbox(provider: MailboxProvider, goal: 'compose' | 'schedule' | null): void {
    const providerName = PROVIDER_NAMES[provider]
    mailboxActions.connect.mutate(provider, {
      onSuccess: (box) => {
        if (!box.canSchedule) {
          // Email works without the calendar, so a message still opens.
          if (goal === 'schedule') setDialog(null)
          toast({
            kind: 'warning',
            message: 'Calendar access wasn’t granted.',
            detail: 'Reconnect to schedule interviews.',
            action: { label: 'Undo', onClick: disconnectMailbox },
            primaryAction: { label: 'Try again', onClick: () => connectMailbox(provider, null) },
          })
          return
        }
        toast({
          kind: 'done',
          message: `${providerName} connected`,
          detail: `Connected as ${box.email}`,
          onUndo: disconnectMailbox,
        })
      },
      // The dialog stays open, so trying again is one click.
      onError: () =>
        toast({
          kind: 'error',
          message: `Couldn’t connect to ${providerName}.`,
          detail: 'Try again to email candidates and schedule interviews.',
        }),
    })
  }

  // The row already has it, so it shows before the rest loads.
  const appliedAt = detail?.submittedAt || row?.submittedAt
  const name = detail?.name || row?.name || row?.email || ''
  const role = detail ? currentRoleFromAnswers(detail.answers) : { role: '', company: '' }
  // The decision is made for this candidate; canDecide is only known once the detail loads.
  const target: CandidateTarget | null = status
    ? { id: appId, name, status, stageId: stageId ?? '', canDecide: detail?.canDecide ?? false }
    : null
  const followed = detail?.followed ?? row?.followed ?? false

  const moveOptions = target ? moveOptionsFor(stages, target, canDecide, isAdmin) : []
  const canDisqualify = target ? disqualifyPlan(target.status, target.canDecide) !== null : false
  // D opens the Disqualify popover only where the button would be enabled (01, 03).
  const canOpenDisqualify = canDecide && canDisqualify

  /** Not in Figma: a link that opens this candidate, for teammates who can open the job. */
  function share(): void {
    void navigator.clipboard.writeText(candidateLink(window.location.origin, jobId, appId)).then(
      () =>
        toast({
          kind: 'done',
          message: 'Link copied',
          detail: 'It opens for teammates who have access to this job.',
        }),
      () => toast({ kind: 'error', message: 'Couldn’t copy the link' }),
    )
  }

  function writeNote(): void {
    selectTab('notes')
    setDrafts((all) => ({ ...all, fresh: all.fresh ?? EMPTY_NOTE }))
  }

  /** Shortlist/Advance: the stage after this one, as picking it in Move to does. */
  function advance(): void {
    const next = stageAfter(stages, stageId)
    if (!target || pending || !next) return
    if (!moveOptions.some((option) => option.enabled && option.stage.id === next.id)) return
    // Not in Figma: the server keeps Hired for good, so one key doesn't do it.
    if (next.kind === 'hired') {
      toast({ kind: 'info', message: 'To hire someone, use Move to' })
      return
    }
    onPick(target, next)
  }

  /**
   * The keys of the Keyboard shortcuts dialog (Figma 11311:249740). Save notes
   * (Ctrl/⌘ + Enter) is the note field's own, and Esc + D is Escape leaving
   * the field (below), then D. Read at key time, so the listener is added once.
   */
  const handleKey = useEffectEvent((event: KeyboardEvent): void => {
    if (!active || event.defaultPrevented || event.isComposing) return
    // Ctrl/⌘ + / toggles the shortcuts dialog, typing or not (03).
    if ((event.ctrlKey || event.metaKey) && event.key === '/') {
      event.preventDefault()
      setShortcutsOpen((open) => !open)
      return
    }
    if (event.ctrlKey || event.metaKey) return
    // A field being typed in keeps its keys, except Alt/⌥ combinations.
    if (isTyping(event.target) && !event.altKey) return
    // With the shortcuts list open, its keys close it and work (not in Figma).
    if (!shortcutsOpen && (moveOpen || disqualifyOpen || keysTaken(panelRef.current, event.target)))
      return

    // ⌥ changes the character, so the physical key is read with it.
    const key = event.altKey ? event.code.replace('Key', '').toLowerCase() : event.key.toLowerCase()
    const act = ((): (() => void) | undefined => {
      // J back and K forward (the user's call, 27 Dec; Figma has them the other way).
      if (key === 'k' || (key === 'arrowright' && !event.altKey)) return goNext || undefined
      if (key === 'j' || (key === 'arrowleft' && !event.altKey)) return goPrevious || undefined
      // Held down, these would run again and again.
      if (event.repeat) return undefined
      if (key === 'a') return advance
      if (event.altKey) return undefined
      if (key === 'd' && canOpenDisqualify) return () => setDisqualifyOpen(true)
      if (key === 'n')
        return () => {
          writeNote()
          setNoteAsked((count) => count + 1)
        }
      return undefined
    })()
    if (!act) return
    // Or the letter would be typed: into the field it was pressed in (⌥), or the note N opens.
    event.preventDefault()
    setShortcutsOpen(false)
    act()
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent): void => handleKey(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])
  // Escape closes the panel once its menus and dialogs are closed (each takes
  // its own Escape first). In one of its fields it only leaves the field, so
  // Figma's Esc + D works; held down, it does no more. While an email or event
  // is being written it stops there too: Close is the way out.
  useDismiss(active, {
    outsidePress: false,
    onDismiss: () => {
      if (isTyping(document.activeElement)) panelRef.current?.focus({ preventScroll: true })
      else close()
    },
    takesEscape: (event) =>
      !event.repeat &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      (isTyping(event.target) || (writing === null && Object.keys(forwards).length === 0)),
  })

  return (
    <>
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={name || 'Candidate'}
        tabIndex={-1}
        // Figma 10670:729527: 910px (PanelFrame), bg/secondary, no shadow.
        className="flex min-w-0 flex-1 flex-col bg-bg-secondary outline-none"
      >
        {/* Figma 10670:729528: 49px, 18px in, a 1px border/Transparent/light
            line inside. Where the candidate is in the stage, a 1px divider and
            Shortcuts 12px apart; at the end, full view (Figma 10670:730043:
            "Zoom, fullview") and Close, 4px apart. */}
        <div className="flex h-[49px] shrink-0 items-center gap-[4px] border-b border-border-transparent-light px-[18px] py-[8px]">
          <div className="flex h-[22px] min-w-0 flex-1 items-center gap-[12px]">
            {place ? (
              <>
                <p className="flex min-w-0 items-center gap-[4px] text-body-xs leading-19_2 whitespace-nowrap text-text-secondary">
                  {/* The spaces are for the text and screen readers; the flex gap draws the 4px. */}
                  <span>
                    {place.at} of {place.of} in
                  </span>{' '}
                  <span className="truncate font-medium text-text-primary">{place.in}</span>{' '}
                  {place.after ? <span>{place.after}</span> : null}
                </p>
                <Divider orientation="vertical" />
              </>
            ) : null}
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={<DashboardIcon name="cmd-solid" size={10} />}
              onClick={() => setShortcutsOpen(true)}
            >
              Shortcuts
            </TextButton>
          </div>
          {/* Not in Figma: what it opens (PanelFrame) and the arrows pointing
              in to go back. Below 910px the panel already fills the window. */}
          <IconButton
            variant="tertiary"
            size="sm"
            className="max-[910px]:hidden"
            aria-label={full ? 'Exit full view' : 'Full view'}
            onClick={() => onFullChange(!full)}
            icon={<DashboardIcon name={full ? 'zoom-exit-outline' : 'zoom-outline'} size={14} />}
          />
          <IconButton
            variant="tertiary"
            size="sm"
            aria-label="Close"
            onClick={close}
            icon={<DashboardIcon name="x-mark-solid" size={14} />}
          />
        </div>

        {/* Figma 10670:729537: 44px with no line under it. The arrows 2px apart
            in 10px of padding, the stage chip 2px on; the actions 20px from the
            right, 18px before Disqualify and Move to, which are 8px apart. */}
        {/* Not in Figma, which is drawn for desktop: on a phone the actions don't
            fit beside the arrows, so Disqualify and Move to share a second row.
            Nothing here may scroll or clip: Disqualify's form opens inside the
            bar, and a sideways scroller cut it off (31 Dec). */}
        <div className="flex h-[44px] shrink-0 items-center justify-between max-[640px]:h-auto max-[640px]:flex-wrap">
          <div className="flex min-w-0 items-center max-[640px]:flex-1">
            <div className="flex items-center gap-[2px] p-[10px]">
              <IconButton
                variant="secondary"
                size="sm"
                aria-label="Previous candidate"
                disabled={!goPrevious}
                onClick={() => {
                  if (!goPrevious) return
                  walkedWith = 'Previous candidate'
                  goPrevious()
                }}
                icon={<DashboardIcon name="chevron-left-solid" size={14} />}
              />
              <IconButton
                variant="secondary"
                size="sm"
                aria-label="Next candidate"
                disabled={!goNext}
                onClick={() => {
                  if (!goNext) return
                  walkedWith = 'Next candidate'
                  goNext()
                }}
                icon={<DashboardIcon name="chevron-right-solid" size={14} />}
              />
            </div>
            {/* Figma 10670:730417: the name in 13px Medium, 2px in and 8px
                before the chip. No motion: Figma draws the two states only.
                When the bar is short of room the name gives way before the chip. */}
            {nameAway && name ? (
              <p
                data-testid="panel-bar-name"
                className="min-w-0 shrink-[999] truncate-cap pr-[8px] pl-[2px] text-body-s font-medium whitespace-nowrap text-text-primary"
              >
                <span className="text-trim-cap">{name}</span>
              </p>
            ) : null}
            {stage ? (
              // On a phone there's room for one: the name takes the chip's place,
              // as the line above still says the stage.
              <div
                className={`flex h-[44px] min-w-0 items-center px-[2px] py-[10px] ${nameAway && name && !walk && index >= 0 ? 'max-[640px]:hidden' : ''}`}
              >
                <StageChip {...stageChip(stage, row?.offerStatus)} />
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-[18px] px-[20px] py-[6px] max-[640px]:contents">
            <div className="flex items-center max-[640px]:shrink-0 max-[640px]:pr-[10px]">
              {/* Figma's tooltips (Show Tooltip) name each action. */}
              <IconButton
                variant="tertiary"
                size="md"
                aria-label="Mail"
                tooltip="Mail"
                disabled={!canDecide}
                onClick={() => compose()}
                icon={<DashboardIcon name="envelope-solid" size={14} />}
              />
              <IconButton
                variant="tertiary"
                size="md"
                aria-label="Schedule event"
                tooltip="Schedule event"
                disabled={!canDecide}
                onClick={() => plan({ kind: 'form', mode: 'create' })}
                icon={<DashboardIcon name="calendar-days-solid" size={14} />}
              />
              <IconButton
                variant="tertiary"
                size="md"
                aria-label="Add comment"
                tooltip="Add comment"
                onClick={writeNote}
                icon={<DashboardIcon name="chat-bubble-oval-left-solid" size={14} />}
              />
              <IconButton
                variant="tertiary"
                size="md"
                aria-label="Download CV"
                tooltip="Download CV"
                onClick={() => onDownloadCv(appId)}
                icon={<DashboardIcon name="arrow-down-tray-outline" size={14} />}
              />
              {/* Figma: "Star", the outline star; Follow is the button by the name.
                Not in Figma: the starred state, a solid star in the list's
                Starred pink, and "Unstar". */}
              <IconButton
                variant="tertiary"
                size="md"
                aria-label={starred ? 'Unstar' : 'Star'}
                tooltip={starred ? 'Unstar' : 'Star'}
                disabled={!onToggleStar}
                onClick={() => onToggleStar?.(appId, !starred)}
                icon={
                  <span className={`inline-flex ${starred ? 'text-text-tags-fuchsia' : ''}`}>
                    <DashboardIcon name={starred ? 'star-solid' : 'star-outline'} size={14} />
                  </span>
                }
              />
              {/* Figma's tooltip here says "Add new stage", which looks like a
                slip. It draws no menu either: the rows are the user's (31 Dec). */}
              <CandidateMoreMenu
                jobId={jobId}
                appId={appId}
                name={name}
                ready={Boolean(detail)}
                canOffer={canDecide && status === 'in_review'}
                canChangeJob={canDecide && Boolean(detail?.canChangeJob)}
                canEdit={canDecide && Boolean(detail?.canEdit)}
                canDelete={isAdmin && Boolean(detail?.canDelete)}
                onShare={share}
                onPrint={() => setPrinting(true)}
                onMoveToJob={(job) => {
                  if (target) onChangeJob(target, job)
                }}
                onCopyToJob={(job) => {
                  if (target) onCopyToJob(target, job)
                }}
                onSendOffer={() => {
                  if (target) onContract(target)
                }}
                onEdit={() => setEditing(true)}
                onDelete={() => {
                  if (target) onDelete(target)
                }}
              />
            </div>
            <div className="flex items-center gap-[8px] max-[640px]:relative max-[640px]:w-full max-[640px]:px-[10px] max-[640px]:pb-[8px] max-[640px]:*:flex-1">
              {/* Not in the API yet: a rejected status is final there, so it answers
                with an error, which is shown (canReopen in lib/applications/stages). */}
              {status === 'rejected' ? (
                <ReengageMenu
                  name={firstName(name)}
                  stages={stages}
                  waiting={waitingRejection(emails.data ?? [], detail?.decidedAt)}
                  decidedAt={detail?.decidedAt}
                  // Until their emails are read, it isn't known which of the two menus it is.
                  disabled={!target || pending || !canDecide || !detail || emails.isPending}
                  onPick={(picked, choice) => {
                    if (target) onReengage(target, picked, { ...choice, reason: whyDisqualified })
                  }}
                />
              ) : (
                <>
                  <DisqualifyPopover
                    open={disqualifyOpen}
                    onOpenChange={setDisqualifyOpen}
                    disabled={!target || !canDisqualify || !canDecide}
                    jobId={jobId}
                    candidateName={name}
                    reasons={reasons}
                    pending={pending}
                    onConfirm={(decision) => {
                      setDisqualifyOpen(false)
                      if (target) onDisqualify(target, decision)
                    }}
                  />
                  <MoveToMenu
                    open={moveOpen}
                    onOpenChange={setMoveOpen}
                    options={moveOptions}
                    onPick={(picked) => {
                      if (target) onPick(target, picked)
                    }}
                    onAddStage={onAddStage}
                    disabled={!target || pending || !canDecide}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Figma 10670:729555: everything under the action bar sits 6px in from
            each side, and scrolls as one: the name and details go up under the
            bar and the tabs stay at the top (Figma 10670:730369). Only up and
            down: it fills the panel's width and never moves sideways. What
            focus scrolls to stops clear of the 44px tabs. */}
        <div
          ref={scrollerRef}
          className="min-h-0 flex-1 scroll-pt-[44px] overflow-x-hidden overflow-y-auto overscroll-y-contain px-[6px]"
        >
          {/* The panel's own width, 910px less the 6px each side, so in full
              view it's a column in the middle. */}
          <div className="mx-auto max-w-[898px]">
            {/* Figma 10670:729557: 12px in and 10px down, then 6px more; the
              avatar, then 14px to the name, the date and the role, 8px apart. */}
            <div ref={detailsRef} className="flex shrink-0 flex-col px-[12px] py-[10px]">
              <div className="flex flex-col gap-[14px] px-[6px]">
                <Avatar size={32} type="initials" colour="green" text={getInitials(name || '?')} />
                <div className="flex flex-col items-start gap-[8px]">
                  {/* A long name wraps rather than losing its end, with Follow
                      beside its first line (break-ui, 29 Dec). */}
                  <div className="flex max-w-full items-baseline gap-[6px]">
                    <h2
                      ref={nameRef}
                      className="min-w-0 text-body-xl leading-[1.3] font-semibold text-trim-cap-lines wrap-anywhere text-text-primary"
                    >
                      {name}
                    </h2>
                    {/* Not in Figma: Unfollow, with user-minus, once followed. */}
                    <TextButton
                      size="md"
                      wrapped
                      underline="never"
                      className="shrink-0"
                      iconLeft={
                        <DashboardIcon
                          name={followed ? 'user-minus-solid' : 'user-plus-solid'}
                          size={11}
                        />
                      }
                      onClick={() => onToggleFollow(appId, !followed)}
                    >
                      {followed ? 'Unfollow' : 'Follow'}
                    </TextButton>
                  </div>
                  {/* Not in Figma: which of their applications this is, and a way to the others. */}
                  {onOpenApplication ? (
                    <ApplicationSwitcher
                      jobId={jobId}
                      appId={appId}
                      jobTitle={jobTitle}
                      stage={stage ? stageChip(stage, row?.offerStatus) : null}
                      onOpen={onOpenApplication}
                    />
                  ) : null}
                  {appliedAt ? (
                    <p className="flex items-center gap-[4px] text-caption-m text-text-secondary">
                      <DashboardIcon name="clock-outline" size={10} />
                      <span className="text-trim-cap">Applied {formatDateTime(appliedAt)}</span>
                    </p>
                  ) : null}
                  {role.role || role.company ? (
                    <p className="flex items-center gap-[4px] text-caption-m text-text-secondary">
                      <DashboardIcon name="briefcase-outline" size={10} />
                      <span className="text-trim-cap">
                        {[role.role, role.company].filter(Boolean).join(' · ')}
                      </span>
                    </p>
                  ) : application.isPending ? (
                    // Not in Figma: the role and tags keep their place while they
                    // load, so the tabs under them don't move.
                    <Skeleton className="h-[10px] w-[170px]" />
                  ) : null}
                  {/* Not in Figma: the candidate's tags, and Add tag. */}
                  {detail ? (
                    <CandidateTags
                      jobId={jobId}
                      appId={appId}
                      applied={detail.tags}
                      canEdit={canDecide}
                      canCreate={canCreateTags}
                      onError={onError}
                      onToast={toast}
                      candidateName={name}
                    />
                  ) : application.isPending ? (
                    // The height of Add tag.
                    <span className="flex h-[22px] items-center">
                      <Skeleton className="h-[14px] w-[56px]" />
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            {/* Figma ATS/Selection. Notes counts the candidate's notes; Figma's red
              dot on Communications needs unread messages, which the API doesn't have.
              It sticks to the top once the details have scrolled away. */}
            <div className="sticky top-0 z-10 bg-bg-secondary">
              <Tabs
                bar="selection"
                tabs={PANEL_TABS.map((item) =>
                  item.key === 'notes' && (row?.noteCount ?? 0) > 0
                    ? { ...item, count: row?.noteCount }
                    : item,
                )}
                value={tab}
                onValueChange={(next) => selectTab(next)}
                aria-label="Candidate details"
              />
            </div>

            {/* Figma 10670:729571: 18px under the tabs and 6px in. The Overview's
              sections pad themselves; the other tabs keep their own 24px edge. */}
            <div className="@container px-[6px] pt-[18px]">
              {application.isError ? (
                <p role="alert" className="px-[12px] text-body-s text-text-secondary">
                  We couldn&apos;t open this application.
                </p>
              ) : detail && tab === 'overview' ? (
                <CandidateOverview
                  jobId={jobId}
                  detail={detail}
                  onError={onError}
                  onOpenEvents={() => {
                    // Next up is an event, so its tab opens, not the last one used.
                    keepPanelView({ comms: 'events' })
                    selectTab('communications')
                  }}
                  onOpenEmail={(messageId) => openLogTarget({ to: 'emails', messageId })}
                  disqualifyReason={whyDisqualified}
                  onCompose={canDecide ? () => compose() : undefined}
                  onToast={toast}
                  canAssign={canDecide}
                  onNotify={onNotify}
                />
              ) : tab === 'overview' ? (
                <CandidateOverviewLoading />
              ) : tab === 'communications' ? (
                <CandidateCommunications
                  jobId={jobId}
                  appId={appId}
                  candidateName={name}
                  jobTitle={jobTitle}
                  canAct={canDecide}
                  canOffer={status === 'in_review'}
                  canForward={canDecide && Boolean(detail?.canForward)}
                  forwards={forwards}
                  onForwards={setForwards}
                  openMessageId={focus?.messageId}
                  draft={dialog?.kind === 'compose' && writerReady ? dialog : null}
                  withCcAndBcc={Boolean(mailbox.data?.canEmail)}
                  onCompose={compose}
                  onCloseDraft={draftDeleted}
                  onSent={(message, scheduled) => {
                    setDialog(null)
                    if (!scheduled) return onNotify(message)
                    toast({
                      kind: 'done',
                      message,
                      onUndo: () => void unschedule(scheduled.messageId, scheduled.draft),
                    })
                  }}
                  onToast={toast}
                  task={dialog?.kind === 'schedule' && writerReady ? dialog.task : null}
                  onTask={plan}
                  onContract={(options) => {
                    if (target) onContract(target, options)
                  }}
                  onNotify={onNotify}
                  onError={onError}
                />
              ) : tab === 'notes' ? (
                <CandidateNotes
                  jobId={jobId}
                  appId={appId}
                  canModerate={canCreateTags}
                  focusNoteId={focus?.noteId}
                  drafts={drafts}
                  onDrafts={setDrafts}
                  onToast={toast}
                  onError={onError}
                />
              ) : tab === 'activity' ? (
                <CandidateActivity
                  jobId={jobId}
                  appId={appId}
                  candidateName={name}
                  jobTitle={jobTitle}
                  application={detail}
                  stages={stages}
                  reasons={reasons}
                  onOpen={openLogTarget}
                  onRestore={
                    target && !pending && moveOptions.some((option) => option.enabled)
                      ? (picked) => onPick(target, picked)
                      : undefined
                  }
                />
              ) : null}
            </div>
          </div>
        </div>
      </aside>
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      {mustConnect ? (
        <ConnectMailboxDialog
          connecting={mailboxActions.connect.isPending ? mailboxActions.connect.variables : null}
          onConnect={(provider) => connectMailbox(provider, writing)}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {editing && detail ? (
        <EditCandidateDialog
          jobId={jobId}
          detail={detail}
          onClose={() => setEditing(false)}
          onToast={toast}
          onError={onError}
        />
      ) : null}
      {printing && detail ? (
        <PrintProfile
          detail={detail}
          jobTitle={jobTitle}
          stageName={stage?.name ?? ''}
          onDone={() => setPrinting(false)}
        />
      ) : null}
    </>
  )
}

export { CandidatePanel }
export type { CandidatePanelProps, PanelTab }
