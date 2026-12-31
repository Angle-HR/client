'use client'

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from 'react'

import { EmailComposer, type KeptEmail } from '@/components/applications/email-composer'
import { EventsPane, type EventTask } from '@/components/applications/events/events-pane'
import { ForwardComposer, type ForwardDraft } from '@/components/applications/forward-composer'
import { SignatureView } from '@/components/applications/signatures/signature-view'
import { WithdrawDialog } from '@/components/contracts/withdraw-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Button, Divider, IconButton, SidebarItem, TextButton, TextInput } from '@/components/ui'
import { BannerSmall } from '@/components/ui/banner'
import { FileUploadedItem } from '@/components/ui/file-upload'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Skeleton } from '@/components/ui/skeleton/skeleton'
import { Status } from '@/components/ui/status'
import {
  bodyOf,
  attachmentFormat,
  emailThreads,
  formatFileSize,
  isLiveOffer,
  messageState,
  offerEventLabel,
  type EmailThread,
  type Message,
  type Offer,
} from '@/lib/applications/communications'
import { keepPanelView, readPanelView, type CommsTab } from '@/lib/applications/panel-view'
import { contractAction } from '@/lib/applications/stages'
import { browserZone, formatInterviewStart } from '@/lib/applications/time'
import { withdrawAndTell, withdrawnToast } from '@/lib/contracts/withdraw'
import { formatDateTime } from '@/lib/dates'
import { colourFor } from '@/lib/jobs/api'
import {
  useCancelApplicationEmail,
  useContractChange,
  useSendApplicationEmail,
} from '@/lib/mutations'
import {
  useApplicationEmails,
  useApplicationInterviews,
  useApplicationOffers,
  useHiringMe,
  useOfferAudit,
  usePeople,
} from '@/lib/queries'
import { requests } from '@/lib/requests'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { ContractOptions } from '@/lib/contracts/paths'

/** Figma has Emails and Events (10670:730682); Offers is the code's own. */
const SUB_TABS: ReadonlyArray<{ key: CommsTab; label: string }> = [
  { key: 'emails', label: 'Emails' },
  { key: 'events', label: 'Events' },
  { key: 'offers', label: 'Offers' },
]

/** The email being written in the Emails tab: a new one, or a reply in one thread. */
interface EmailDraft {
  /** The subject of the thread being answered. */
  replyTo?: string
  /** A deleted email Undo brought back, and whether it was popped out. */
  kept?: KeptEmail
  poppedOut?: boolean
}

type Forwards = Readonly<Record<string, ForwardDraft>>

type RestoredDraft = Required<Pick<EmailDraft, 'kept'>> & EmailDraft

interface CandidateCommunicationsProps {
  jobId: string
  appId: string
  candidateName: string
  /** The job's title, for a new booking link's name. */
  jobTitle: string
  /** Whether the person may write, schedule and make offers (the same access as deciding). */
  canAct: boolean
  /** The application is still open, so an offer can be made. */
  canOffer: boolean
  /** Emails can go on to teammates. */
  canForward?: boolean
  /** The emails being forwarded, by id, which the panel keeps while other tabs show. */
  forwards?: Forwards
  onForwards?: (change: (current: Forwards) => Forwards) => void
  initialTab?: CommsTab
  /** The email to open first, from the Activity log. */
  openMessageId?: string
  /** The email being written, once the panel has checked the mailbox. */
  draft: EmailDraft | null
  /** Figma's "with CC and Bcc": sending from their own mailbox. */
  withCcAndBcc: boolean
  /** Asks to write: a new email, or a reply to the thread with this subject. */
  onCompose: (replyTo?: string) => void
  /** The bin. Told what was deleted, for Undo; null when nothing was written. */
  onCloseDraft: (deleted: RestoredDraft | null) => void
  /** Sent, or scheduled: then with what Undo needs to stop it and open it again. */
  onSent: (message: string, scheduled?: { messageId: string; draft: RestoredDraft }) => void
  /** What is being done in the Events tab, once the panel has checked the calendar. */
  task: EventTask | null
  onTask: (task: EventTask | null) => void
  /** Opens the contract's page, or an offer's terms when there is none. */
  onContract: (options?: ContractOptions) => void
  onNotify: (message: string) => void
  /** The panel's toasts, for the composer's "Template applied · Undo". */
  onToast: (toast: Omit<JobToastState, 'id'>) => void
  onError: (cause: unknown) => void
}

/** What was sent to the candidate, what is planned with them, and the offers made to them. */
function CandidateCommunications(props: CandidateCommunicationsProps): ReactElement {
  const [tab, setTab] = useState<CommsTab>(
    () =>
      props.initialTab ?? (props.draft ? 'emails' : props.task ? 'events' : readPanelView().comms),
  )
  // Remembered for the next candidate, and for coming back.
  useEffect(() => keepPanelView({ comms: tab }), [tab])
  // Writing an email brings the Emails tab forward.
  const draftKey = props.draft ? `draft:${props.draft.replyTo ?? ''}` : null
  const [seenDraft, setSeenDraft] = useState(draftKey)
  if (draftKey !== seenDraft) {
    setSeenDraft(draftKey)
    if (draftKey) setTab('emails')
  }
  // And an event, the Events tab.
  const [seenTask, setSeenTask] = useState(props.task)
  if (props.task !== seenTask) {
    setSeenTask(props.task)
    if (props.task) setTab('events')
  }
  const emails = useApplicationEmails(props.jobId, props.appId)
  const interviews = useApplicationInterviews(props.jobId, props.appId)
  const offers = useApplicationOffers(props.jobId, props.appId)
  const counts: Record<CommsTab, number> = {
    emails: emails.data?.length ?? 0,
    events: (interviews.data ?? []).filter((item) => item.status === 'scheduled').length,
    offers: (offers.data ?? []).filter(isLiveOffer).length,
  }

  return (
    // 12px in, so the control, headings and cards start on the avatar's line
    // (the user's call, 29 Dec); rows with a hover sit out by their own padding.
    <div className="flex flex-col gap-[20px] px-[12px]">
      {/* Figma 10670:730682: a Segmented Control, two options with Toggle On. */}
      <SegmentedControl
        aria-label="Communications"
        className="w-fit"
        options={SUB_TABS.map((item) => ({
          key: item.key,
          label: item.label,
          count: counts[item.key] > 0 ? counts[item.key] : undefined,
        }))}
        value={tab}
        onValueChange={setTab}
      />
      {tab === 'emails' ? (
        <EmailsPane {...props} messages={emails.data} failed={emails.isError} />
      ) : tab === 'events' ? (
        // Figma: 28px under the control, 8 more than the emails.
        <div className="pt-[8px] pb-[40px]">
          <EventsPane
            {...props}
            onToast={props.onToast}
            items={interviews.data}
            failed={interviews.isError ? <Failed what="the events" /> : null}
            empty={(create) => (
              <Empty
                icon="calendar-days-solid"
                title="No event yet"
                text="Schedule calls and interview will show here."
                action={
                  props.canAct ? (
                    <Button variant="secondary" accent="blue" size="sm" onClick={create}>
                      Create an event
                    </Button>
                  ) : undefined
                }
              />
            )}
          />
        </div>
      ) : (
        <OffersPane {...props} items={offers.data} failed={offers.isError} />
      )}
    </div>
  )
}

/**
 * Figma's first-time states (10670:730684, 10670:730763): a 24px icon, the
 * title and a line in text/secondary, and a small blue Secondary button.
 */
function Empty({
  icon,
  title,
  text,
  action,
}: {
  icon: string
  title: string
  text: string
  action?: ReactElement
}): ReactElement {
  return (
    <div className="flex min-h-[424px] flex-col items-center justify-center gap-[12px]">
      <span className="inline-flex size-[24px] items-center justify-center text-text-secondary">
        <DashboardIcon name={icon} size={24} />
      </span>
      <div className="flex w-full flex-col items-center gap-[10px] p-[10px] text-center text-text-secondary">
        <p className="text-body-s leading-19_5 font-medium">{title}</p>
        <p className="text-body-xs leading-19_2">{text}</p>
      </div>
      {action}
    </div>
  )
}

function Failed({ what }: { what: string }): ReactElement {
  return (
    <p role="alert" className="text-body-s text-text-secondary">
      We couldn&apos;t load {what}.
    </p>
  )
}

/**
 * Figma's Status (Small) for where an email is: Neutral with check-circle for
 * a sent one ("Delivered" in Figma; the API only knows it was sent) and Error
 * for one that failed. The clock and the cross are the code's own.
 */
const STATUS_FOR = {
  ok: { kind: 'neutral', icon: 'check-circle-solid' },
  wait: { kind: 'neutral', icon: 'clock-solid' },
  bad: { kind: 'error', icon: undefined },
  off: { kind: 'neutral', icon: 'x-circle-solid' },
} as const

/** Who on the team sent an email. */
function useSender(message: Message) {
  const me = useHiringMe()
  const people = usePeople()
  const mine = message.senderId === '' || message.senderId === me.data?.user_id
  const senderId = mine ? (me.data?.user_id ?? '') : message.senderId
  return { mine, senderId, sender: people.data?.find((person) => person.id === senderId) }
}

/**
 * One email in a thread (Figma: Email, 10102:668017). Closed it is the
 * header; open it shows the message, its files and what to do next. The
 * fill shows on hover (Figma's Hover state). Not in Figma: a click anywhere
 * on the header opens or closes it, not only the arrow (the user's call, 22 Dec).
 */
function EmailItem({
  message,
  open,
  onToggle,
  candidateName,
  canAct,
  replying,
  onReply,
  forwarding,
  onForward,
  onSchedule,
  onCancel,
  cancelling,
}: {
  message: Message
  open: boolean
  onToggle: () => void
  candidateName: string
  canAct: boolean
  replying: boolean
  onReply: () => void
  forwarding: boolean
  /** Left out when it can't be forwarded. */
  onForward?: () => void
  onSchedule: () => void
  onCancel: () => void
  cancelling: boolean
}): ReactElement {
  const { mine, senderId, sender } = useSender(message)
  // Closed with the bin, its button takes focus back.
  const forwardButton = useRef<HTMLButtonElement>(null)
  const wasForwarding = useRef(forwarding)
  useEffect(() => {
    if (wasForwarding.current && !forwarding && document.activeElement === document.body)
      forwardButton.current?.focus({ preventScroll: true })
    wasForwarding.current = forwarding
  }, [forwarding])
  const label = mine ? 'You' : sender?.name || 'Someone on your team'
  // The avatar is the person, as in Figma and the composer's From: their
  // photo, else their initials in their tint ("You" would draw a Y).
  const person = {
    name: sender?.name || label,
    colour: sender?.colour ?? colourFor(senderId || 'you'),
    avatarUrl: sender?.avatarUrl,
  }
  const state = messageState(message)
  const status = STATUS_FOR[state.tone]
  const when =
    message.status === 'scheduled'
      ? `Goes ${formatDateTime(message.scheduledAt)}`
      : formatDateTime(message.sentAt || message.createdAt)

  return (
    <li className="flex flex-col gap-[20px] rounded-lg-10 p-[12px] transition-colors duration-100 ease-figma-in hover:bg-bg-transparent-lighter">
      {/* The arrow is the control for the keyboard and screen readers: its click
          bubbles up to this one, so the two never toggle twice. */}
      <div className="flex w-full cursor-pointer items-center gap-[10px]" onClick={onToggle}>
        <PersonAvatar person={person} size={32} circular />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-[2px] pt-[2px]">
          <p className="flex min-h-[14px] items-center gap-[8px] text-body-s leading-19_5 font-semibold text-text-primary">
            {label}
          </p>
          <div className="flex min-w-0 items-center gap-[4px] whitespace-nowrap">
            <span className="text-body-xs leading-19_2 font-medium text-text-tertiary">To:</span>
            <span className="flex min-h-[20px] min-w-0 items-center gap-[4px]">
              <span className="truncate text-body-s leading-19_5 text-text-secondary">
                {candidateName}
              </span>
              <span className="text-body-s leading-19_5 text-text-light">·</span>
              <span className="truncate text-body-xs leading-19_2 text-text-light">{when}</span>
            </span>
            <Status status={status.kind} size="small" icon={status.icon}>
              {state.label}
            </Status>
          </div>
        </div>
        <IconButton
          variant="tertiary"
          size="md"
          aria-label={open ? `Close ${message.subject}` : `Open ${message.subject}`}
          aria-expanded={open}
          icon={<DashboardIcon name={open ? 'chev-down-solid' : 'chev-right-solid'} size={14} />}
        />
      </div>
      {open ? (
        <>
          <div className="flex w-full flex-col items-center gap-[18px]">
            {message.status === 'scheduled' ? (
              // Not in Figma: when it goes, and Cancel while it still can be
              // stopped, over the message as Notion Mail has it.
              <BannerSmall
                state="info"
                showCloseButton={false}
                withButton={canAct}
                buttonLabel="Cancel"
                onUndo={() => {
                  if (!cancelling) onCancel()
                }}
                className="w-full"
              >
                {`Sends ${formatInterviewStart(message.scheduledAt, browserZone())}`}
              </BannerSmall>
            ) : null}
            <p className="w-full px-[2px] text-body-s leading-19_5 whitespace-pre-wrap text-text-primary">
              {message.body}
            </p>
            {message.error ? (
              <p className="w-full px-[2px] text-body-xs text-text-error">{message.error}</p>
            ) : null}
            {message.signatureHtml ? (
              // Figma 10670:735001. Not in the API yet (lib/applications/signatures.ts).
              <SignatureView html={message.signatureHtml} className="w-full px-[2px]" />
            ) : null}
            {message.attachments.length > 0 ? (
              // Not in the API yet: downloading a sent file (Figma has a download button).
              <ul
                aria-label="Attachments"
                className="flex w-full flex-wrap items-center gap-[4px] py-[6px] pr-[16px] pl-[2px]"
              >
                {message.attachments.map((file) => (
                  <li key={file.id} title={formatFileSize(file.sizeBytes)}>
                    <FileUploadedItem
                      fileName={file.filename}
                      fileType={attachmentFormat(file)}
                      state="completed"
                      wrapped
                      removable={false}
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {canAct ? (
            // Figma (10102:668017) also has Add to Task, which the API can't do yet.
            <div className="flex flex-wrap items-center gap-[7px] pt-[10px]">
              <TextButton
                size="md"
                bold
                wrapped
                underline="never"
                iconLeft={<DashboardIcon name="arrow-uturn-left-solid" size={11} />}
                disabled={replying}
                onClick={onReply}
              >
                Reply
              </TextButton>
              {onForward ? (
                // Figma spells it "Foward". Its arrow comes after the word.
                <TextButton
                  ref={forwardButton}
                  size="md"
                  bold
                  wrapped
                  underline="never"
                  iconRight={<DashboardIcon name="arrow-right-solid" size={10} />}
                  disabled={forwarding}
                  onClick={onForward}
                >
                  Forward
                </TextButton>
              ) : null}
              <Divider orientation="vertical" />
              <TextButton
                size="md"
                bold
                wrapped
                underline="never"
                iconLeft={<DashboardIcon name="calendar-solid" size={11} />}
                onClick={onSchedule}
              >
                Create an event
              </TextButton>
            </div>
          ) : null}
        </>
      ) : null}
    </li>
  )
}

/** The newest email in a thread starts open; the others are a click away. */
function useOpenEmails(
  first?: string,
): [(thread: EmailThread, id: string) => boolean, (id: string, open: boolean) => void] {
  const [toggled, setToggled] = useState<Record<string, boolean>>(() =>
    first ? { [first]: true } : {},
  )
  return [
    (thread, id) => toggled[id] ?? id === thread.messages[thread.messages.length - 1]?.id,
    (id, open) => setToggled((current) => ({ ...current, [id]: open })),
  ]
}

/**
 * Figma's Emails tab (10670:730604): threads on the left, a 21px gutter with a
 * hairline, and the open thread or the email being written on the right.
 */
function EmailsPane({
  jobId,
  appId,
  candidateName,
  canAct,
  draft,
  withCcAndBcc,
  canForward = false,
  forwards = {},
  onForwards,
  onCompose,
  onCloseDraft,
  onSent,
  onTask,
  onNotify,
  onToast,
  onError,
  openMessageId,
  messages,
  failed,
}: CandidateCommunicationsProps & {
  messages: Message[] | undefined
  failed: boolean
}): ReactElement {
  const cancel = useCancelApplicationEmail(jobId, appId)
  const again = useSendApplicationEmail(jobId, appId)

  /** Undo schedules it again, as the Overview's "Email deleted" does. Not in Figma. */
  function stop(message: Message): void {
    cancel.mutate(message.id, {
      onSuccess: () =>
        onToast({
          kind: 'done',
          message: 'Scheduled email cancelled',
          // Its files went with it, so one that had any can't come back whole.
          onUndo: message.attachments.length
            ? undefined
            : () => void again.mutateAsync(bodyOf(message)).catch(onError),
        }),
      onError,
    })
  }
  const [query, setQuery] = useState('')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [poppedOut, setPoppedOut] = useState(draft?.poppedOut ?? false)
  // Undo of a deleted draft: it opens where it was, a reply in its thread.
  const [seenKept, setSeenKept] = useState<KeptEmail | undefined>()
  if (draft?.kept !== seenKept) {
    setSeenKept(draft?.kept)
    if (draft?.kept) {
      setPoppedOut(draft.poppedOut ?? false)
      setSelectedKey(null)
    }
  }
  const [isOpen, setOpen] = useOpenEmails(openMessageId)

  const writingNew = draft !== null && draft.replyTo === undefined
  // A thread read while a new email waits, minimised, at the bottom: an open
  // one never covers a thread (the user's call, 30 Dec).
  const [reading, setReading] = useState(false)
  const [wasWritingNew, setWasWritingNew] = useState(writingNew)
  if (writingNew !== wasWritingNew) {
    setWasWritingNew(writingNew)
    setReading(false)
  }

  // Popped out and minimised, the email drops to the bottom of the panel's
  // view and stays there as it scrolls, as Gmail's does (the user's call,
  // 30 Dec). It keeps its place in the tree, so nothing typed is lost.
  const [minimised, setMinimised] = useState(false)
  const popRef = useRef<HTMLDivElement>(null)
  const sinking = Boolean(draft !== null && minimised)
  // The emails row reaches the bottom of the panel, so the divider line does.
  const rowRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = rowRef.current
    let scroller = row?.parentElement ?? null
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY))
      scroller = scroller.parentElement
    if (!row || !scroller) return
    const view = scroller
    const fit = () => {
      const top =
        row.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop
      const room = view.clientHeight - top - parseFloat(getComputedStyle(view).paddingBottom)
      row.style.minHeight = `${Math.max(424, Math.floor(room))}px`
    }
    fit()
    const sized = new ResizeObserver(fit)
    sized.observe(view)
    if (view.firstElementChild) sized.observe(view.firstElementChild)
    return () => sized.disconnect()
  })
  useLayoutEffect(() => {
    const box = popRef.current
    if (!box) return
    if (!sinking) {
      box.style.top = ''
      return
    }
    let scroller = box.parentElement
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY))
      scroller = scroller.parentElement
    const pane = box.offsetParent
    if (!scroller || !pane) return
    const view = scroller
    const place = () => {
      const top = view.getBoundingClientRect().bottom - pane.getBoundingClientRect().top
      box.style.top = `${top - box.offsetHeight}px`
    }
    place()
    view.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    const sized = new ResizeObserver(place)
    sized.observe(box)
    return () => {
      view.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
      sized.disconnect()
    }
  }, [sinking, poppedOut])
  if (failed) return <Failed what="the emails" />
  if (!messages) return <p className="text-body-s text-text-secondary">Loading…</p>

  const threads = emailThreads(messages)
  if (threads.length === 0 && !writingNew) {
    return (
      <Empty
        icon="envelope-solid"
        title="No emails yet"
        text="Emails you send and receive will show here."
        action={
          canAct ? (
            <Button
              variant="secondary"
              accent="blue"
              size="sm"
              iconSuffix={<DashboardIcon name="paper-airplane-solid" size={14} />}
              onClick={() => onCompose()}
            >
              Send email
            </Button>
          ) : undefined
        }
      />
    )
  }

  const needle = query.trim().toLowerCase()
  const shown = needle
    ? threads.filter(
        (thread) =>
          thread.subject.toLowerCase().includes(needle) ||
          thread.messages.some((message) => message.body.toLowerCase().includes(needle)),
      )
    : threads
  const selected =
    threads.find((thread) => thread.key === selectedKey) ??
    threads.find((thread) => thread.messages.some((message) => message.id === openMessageId)) ??
    // Brought back in a panel opened again: the thread it answers.
    threads.find((thread) => draft?.kept && thread.subject === draft.replyTo) ??
    threads[0]
  const onNewMail = writingNew && !reading

  function setForward(id: string, next: ForwardDraft | null): void {
    onForwards?.((current) => {
      const changed = { ...current }
      if (next) changed[id] = next
      else delete changed[id]
      return changed
    })
  }

  /** The bin, with the reply's Undo, when something was written. */
  function discardForward(id: string): void {
    const kept = forwards[id]
    setForward(id, null)
    if (kept && (kept.to.length > 0 || kept.note.trim()))
      onToast({ kind: 'done', message: 'Draft deleted', onUndo: () => setForward(id, kept) })
  }

  /** Back to the new email, in its own place in the tab (the user's call, 30 Dec). */
  function reopen(): void {
    setMinimised(false)
    setPoppedOut(false)
    setReading(false)
  }

  function composer(surface: 'plain' | 'card', replyTo?: string): ReactNode {
    return (
      <EmailComposer
        jobId={jobId}
        appId={appId}
        candidateName={candidateName}
        withCcAndBcc={withCcAndBcc}
        surface={surface}
        replyTo={replyTo}
        poppedOut={replyTo === undefined ? poppedOut : undefined}
        // Figma's First time state has Pop out too, with no thread to cover.
        onPopOut={replyTo === undefined ? setPoppedOut : undefined}
        closed={minimised}
        onMinimise={(closed) => (closed || replyTo !== undefined ? setMinimised(closed) : reopen())}
        roomy={surface === 'plain' && replyTo === undefined}
        onSent={(message, scheduled) => {
          setPoppedOut(false)
          setMinimised(false)
          onSent(
            message,
            scheduled && {
              messageId: scheduled.messageId,
              draft: { kept: scheduled.kept, replyTo, poppedOut },
            },
          )
        }}
        kept={draft?.kept}
        onDiscard={(kept) => {
          setPoppedOut(false)
          setMinimised(false)
          onCloseDraft(kept && { kept, replyTo, poppedOut })
        }}
        onToast={onToast}
      />
    )
  }

  return (
    // Figma 10670:731233: the 202px list, 2px, the 21px divider strip, 2px,
    // then the open email. Not in Figma: a panel narrower than 640px (a phone)
    // has no room for both, so the email goes under the list, as the Overview's
    // columns do, with the line between them lying down.
    <div
      ref={rowRef}
      className="flex min-h-[424px] w-full items-stretch gap-[2px] @max-[640px]:flex-col @max-[640px]:gap-[16px]"
    >
      <div className="flex w-[202px] shrink-0 flex-col gap-[16px] @max-[640px]:w-full">
        <TextInput
          size="sm"
          showPrefixIcon
          prefixIcon={<DashboardIcon name="magnifying-glass-solid" size={12} />}
          placeholder="Search"
          aria-label="Search emails"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="flex flex-col gap-[8px]">
          <ul aria-label="Email threads" className="flex flex-col gap-[2px]">
            {/* Figma draws the email being written as a loading row. */}
            {writingNew ? (
              // The row is as big as an email's, so the gaps match; the bar is
              // Figma's, 5px and 8px inside it, as an email's title is.
              <li>
                <button
                  type="button"
                  aria-label="New mail"
                  aria-current={onNewMail ? 'page' : undefined}
                  className="flex h-[27px] w-full cursor-pointer rounded-sm-7 px-[8px] py-[5px]"
                  onClick={() => {
                    if (reading) reopen()
                  }}
                >
                  <Skeleton className="h-full w-full" />
                </button>
              </li>
            ) : null}
            {shown.map((thread) => (
              <li key={thread.key}>
                <SidebarItem
                  label={thread.subject || '(No subject)'}
                  active={!onNewMail && thread.key === selected?.key}
                  onClick={() => {
                    setSelectedKey(thread.key)
                    // Not in Figma: the draft is minimised, so the thread shows.
                    if (writingNew) {
                      setReading(true)
                      setMinimised(true)
                    }
                  }}
                />
              </li>
            ))}
            {needle && shown.length === 0 ? (
              <li className="px-[8px] py-[4px] text-body-xs text-text-tertiary">No matches</li>
            ) : null}
          </ul>
          {canAct ? (
            <TextButton
              size="sm"
              wrapped
              underline="never"
              className="w-fit"
              iconRight={<DashboardIcon name="plus-solid" size={10} />}
              disabled={writingNew}
              onClick={() => onCompose()}
            >
              New email
            </TextButton>
          ) : null}
        </div>
      </div>
      <div className="flex w-[21px] shrink-0 justify-center @max-[640px]:hidden">
        <Divider orientation="vertical" width="hairline" />
      </div>
      <div className="hidden @max-[640px]:flex">
        <Divider width="hairline" />
      </div>
      <div className="relative min-w-0 flex-1">
        {!onNewMail && selected ? (
          <div className="flex flex-col gap-[10px] pt-[6px]">
            <h3 className="px-[14px] py-[3px] text-body-s leading-19_5 font-semibold text-text-primary">
              {selected.subject || '(No subject)'}
            </h3>
            <ul
              aria-label={`Emails about ${selected.subject || 'no subject'}`}
              className="flex flex-col gap-[10px]"
            >
              {selected.messages.map((message) => (
                <EmailRow
                  key={message.id}
                  below={
                    canForward && forwards[message.id] ? (
                      <ForwardingItem
                        jobId={jobId}
                        appId={appId}
                        message={message}
                        candidateName={candidateName}
                        draft={forwards[message.id]!}
                        onChange={(next) => setForward(message.id, next)}
                        onDone={(text) => {
                          setForward(message.id, null)
                          onNotify(text)
                        }}
                        onDiscard={() => discardForward(message.id)}
                      />
                    ) : null
                  }
                >
                  <EmailItem
                    message={message}
                    open={isOpen(selected, message.id)}
                    onToggle={() => setOpen(message.id, !isOpen(selected, message.id))}
                    candidateName={candidateName}
                    canAct={canAct}
                    replying={draft?.replyTo === selected.subject}
                    onReply={() => onCompose(selected.subject)}
                    forwarding={forwards[message.id] !== undefined}
                    // One still to go, or that never went, isn't an email to pass on.
                    onForward={
                      canForward && message.status === 'sent'
                        ? () => setForward(message.id, { to: [], note: '' })
                        : undefined
                    }
                    onSchedule={() => onTask({ kind: 'form', mode: 'create' })}
                    cancelling={cancel.isPending}
                    onCancel={() => stop(message)}
                  />
                </EmailRow>
              ))}
            </ul>
            {draft?.replyTo !== undefined && draft.replyTo === selected.subject ? (
              // Minimised, a reply drops to the bottom too (Figma 10670:731161).
              <div ref={popRef} className={sinking ? 'absolute right-0 left-0 z-10' : undefined}>
                {composer('card', selected.subject)}
              </div>
            ) : null}
          </div>
        ) : null}
        {writingNew ? (
          // One place in the tree wherever it shows, so nothing typed is lost.
          // Figma 10670:731162: a new email sits on the panel with no card,
          // whether or not there are emails already. Popped out (10670:730956):
          // 544px at the pane's right, 88px down, over the new mail and never
          // over a thread. Minimised, it drops to the bottom of the panel's
          // view (the user's calls, 30 Dec).
          <div
            ref={popRef}
            className={
              poppedOut
                ? 'absolute top-[88px] right-0 z-10 w-[544px] max-w-full'
                : sinking
                  ? 'absolute right-0 left-0 z-10'
                  : undefined
            }
          >
            {composer(poppedOut ? 'card' : 'plain')}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function ForwardingItem(props: Omit<ComponentProps<typeof ForwardComposer>, 'from'>): ReactElement {
  const { mine, sender } = useSender(props.message)
  return (
    <li>
      <ForwardComposer
        {...props}
        from={{
          name: sender?.name || (mine ? 'You' : 'Someone on your team'),
          email: sender?.email,
        }}
      />
    </li>
  )
}

/** A hairline above each email, as Figma's thread has (10670:731052). */
function EmailRow({
  below,
  children,
}: {
  /** The email being forwarded, under the one it passes on. */
  below?: ReactNode
  children: ReactNode
}): ReactElement {
  return (
    <>
      <li aria-hidden="true" className="flex">
        <Divider width="hairline" />
      </li>
      {children}
      {below}
    </>
  )
}

function OffersPane({
  jobId,
  appId,
  canAct,
  canOffer,
  onContract,
  candidateName,
  onNotify,
  onToast,
  onError,
  items,
  failed,
}: CandidateCommunicationsProps & { items: Offer[] | undefined; failed: boolean }): ReactElement {
  const withdraw = useContractChange(jobId, appId)
  const [withdrawing, setWithdrawing] = useState<string | null>(null)
  const [auditId, setAuditId] = useState<string | null>(null)
  const audit = useOfferAudit(jobId, appId, auditId)

  async function openSigned(offerId: string): Promise<void> {
    try {
      const link = await requests.getOfferDocumentLink(jobId, appId, offerId)
      if (link.url) window.open(link.url, '_blank', 'noopener,noreferrer')
    } catch (cause) {
      onError(cause)
    }
  }

  if (failed) return <Failed what="the offers" />
  if (!items) return <p className="text-body-s text-text-secondary">Loading…</p>
  const hasLive = items.some(isLiveOffer)
  // The one the contract's page opens.
  const current = (items.find(isLiveOffer) ?? items[0])?.id
  const newOffer =
    canAct && canOffer && !hasLive ? (
      <Button variant="secondary" size="sm" className="w-fit" onClick={() => onContract()}>
        Make an offer
      </Button>
    ) : null

  if (items.length === 0) {
    return (
      <Empty
        icon="briefcase-solid"
        title="No offers yet"
        text={
          canOffer
            ? 'Send an offer letter to sign online.'
            : 'An offer can be made while the application is open.'
        }
        action={newOffer ?? undefined}
      />
    )
  }

  return (
    <div className="flex flex-col gap-[12px]">
      {newOffer}
      <ul className="flex flex-col gap-[10px]">
        {items.map((offer) => (
          <li
            key={offer.id}
            className="flex flex-col gap-[8px] rounded-lg-10 p-[12px] outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
          >
            <div className="flex items-center justify-between gap-[12px]">
              <p className="min-w-0 truncate text-body-s font-medium text-text-primary">
                {offer.title}
              </p>
              <span className="shrink-0 text-body-xs text-text-secondary capitalize">
                {offer.status}
              </span>
            </div>
            <p className="text-caption-m text-text-secondary">
              {[
                offer.compensation,
                offer.startDate ? `starts ${offer.startDate.slice(0, 10)}` : '',
                offer.signedAt
                  ? `signed ${formatDateTime(offer.signedAt)} by ${offer.signedName}`
                  : offer.declinedAt
                    ? `declined ${formatDateTime(offer.declinedAt)}`
                    : offer.viewedAt
                      ? `opened ${formatDateTime(offer.viewedAt)}`
                      : offer.sentAt
                        ? `sent ${formatDateTime(offer.sentAt)}`
                        : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {offer.declineReason ? (
              <p className="text-body-xs text-text-secondary">“{offer.declineReason}”</p>
            ) : null}
            <div className="flex flex-wrap gap-[12px]">
              {canAct && offer.id === current ? (
                <TextButton size="sm" onClick={() => onContract({ view: true })}>
                  {contractAction(offer.status) ?? 'View contract'}
                </TextButton>
              ) : null}
              {canAct && isLiveOffer(offer) ? (
                <TextButton size="sm" onClick={() => onContract({ send: true })}>
                  {offer.status === 'draft' ? 'Send' : 'Resend'}
                </TextButton>
              ) : null}
              {canAct && isLiveOffer(offer) && offer.status !== 'draft' ? (
                <TextButton size="sm" onClick={() => setWithdrawing(offer.id)}>
                  Withdraw
                </TextButton>
              ) : null}
              {offer.status === 'signed' && offer.hasDocument ? (
                <TextButton size="sm" onClick={() => void openSigned(offer.id)}>
                  Signed copy
                </TextButton>
              ) : null}
              {offer.status !== 'draft' ? (
                <TextButton
                  size="sm"
                  onClick={() => setAuditId(auditId === offer.id ? null : offer.id)}
                >
                  {auditId === offer.id ? 'Hide history' : 'History'}
                </TextButton>
              ) : null}
            </div>
            {auditId === offer.id ? (
              <ol className="flex flex-col gap-[6px] border-t border-border-transparent-light pt-[8px]">
                {(audit.data ?? []).map((event) => (
                  <li key={event.id} className="text-caption-m text-text-secondary">
                    {offerEventLabel(event)} · {formatDateTime(event.at)}
                    {event.ip ? ` · ${event.ip}` : ''}
                  </li>
                ))}
                {audit.isError ? (
                  <li className="text-caption-m">We couldn&apos;t load the history.</li>
                ) : null}
              </ol>
            ) : null}
          </li>
        ))}
      </ul>
      {withdrawing ? (
        <WithdrawDialog
          jobId={jobId}
          candidateName={candidateName}
          pending={withdraw.isPending}
          onToast={onToast}
          onWithdraw={(withdrawal) => {
            const ref = { jobId, appId, id: withdrawing }
            let missed = ''
            withdraw.mutate(
              async () => {
                const done = await withdrawAndTell(ref, withdrawal)
                missed = done.missed
                return done.contract
              },
              {
                onSuccess: ({ undoId }) => {
                  setWithdrawing(null)
                  onToast({
                    ...withdrawnToast(missed),
                    onUndo: undoId
                      ? () => withdraw.mutate(() => requests.undoContract(ref, undoId), { onError })
                      : undefined,
                  })
                },
                onError,
              },
            )
          }}
          onEdit={() => onContract({ view: true })}
          onClose={() => setWithdrawing(null)}
        />
      ) : null}
    </div>
  )
}

export { CandidateCommunications }
export type { CandidateCommunicationsProps, CommsTab, EmailDraft, Forwards, RestoredDraft }
