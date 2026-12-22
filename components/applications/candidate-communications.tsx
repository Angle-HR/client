'use client'

import { useEffect, useState, type ReactElement, type ReactNode } from 'react'

import { EmailComposer } from '@/components/applications/email-composer'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  Button,
  Checkbox,
  Divider,
  IconButton,
  SidebarItem,
  TextButton,
  TextInput,
} from '@/components/ui'
import { FileUploadedItem } from '@/components/ui/file-upload'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Status } from '@/components/ui/status'
import {
  attachmentFormat,
  emailThreads,
  formatFileSize,
  isLiveOffer,
  messageState,
  offerEventLabel,
  type EmailThread,
  type Interview,
  type Message,
  type Offer,
} from '@/lib/applications/communications'
import { keepPanelView, readPanelView, type CommsTab } from '@/lib/applications/panel-view'
import { formatInterviewTime } from '@/lib/applications/time'
import { formatDateTime } from '@/lib/dates'
import { colourFor } from '@/lib/jobs/api'
import { useCancelApplicationEmail, useInterviewActions, useOfferActions } from '@/lib/mutations'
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
}

interface CandidateCommunicationsProps {
  jobId: string
  appId: string
  candidateName: string
  /** Whether the person may write, schedule and make offers (the same access as deciding). */
  canAct: boolean
  /** The application is still open, so an offer can be made. */
  canOffer: boolean
  initialTab?: CommsTab
  /** The email being written, once the panel has checked the mailbox. */
  draft: EmailDraft | null
  /** Figma's "with CC and Bcc": sending from their own mailbox. */
  withCcAndBcc: boolean
  /** Asks to write: a new email, or a reply to the thread with this subject. */
  onCompose: (replyTo?: string) => void
  onCloseDraft: () => void
  onSent: (message: string) => void
  onSchedule: (interview?: Interview) => void
  onOffer: (draft?: Offer) => void
  onNotify: (message: string) => void
  /** The panel's toasts, for the composer's "Template applied · Undo". */
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
  onError: (cause: unknown) => void
}

/** What was sent to the candidate, what is planned with them, and the offers made to them. */
function CandidateCommunications(props: CandidateCommunicationsProps): ReactElement {
  const [tab, setTab] = useState<CommsTab>(
    () => props.initialTab ?? (props.draft ? 'emails' : readPanelView().comms),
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
  const emails = useApplicationEmails(props.jobId, props.appId)
  const interviews = useApplicationInterviews(props.jobId, props.appId)
  const offers = useApplicationOffers(props.jobId, props.appId)
  const counts: Record<CommsTab, number> = {
    emails: emails.data?.length ?? 0,
    events: (interviews.data ?? []).filter((item) => item.status === 'scheduled').length,
    offers: (offers.data ?? []).filter(isLiveOffer).length,
  }

  return (
    <div className="flex flex-col gap-[20px]">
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
        <EventsPane {...props} items={interviews.data} failed={interviews.isError} />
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
  onSchedule: () => void
  onCancel: () => void
  cancelling: boolean
}): ReactElement {
  const me = useHiringMe()
  const people = usePeople()
  const mine = message.senderId === '' || message.senderId === me.data?.user_id
  const senderId = mine ? (me.data?.user_id ?? '') : message.senderId
  const sender = people.data?.find((person) => person.id === senderId)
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
            <p className="w-full px-[2px] text-body-s leading-19_5 whitespace-pre-wrap text-text-primary">
              {message.body}
            </p>
            {message.error ? (
              <p className="w-full px-[2px] text-body-xs text-text-error">{message.error}</p>
            ) : null}
            {message.attachments.length > 0 ? (
              // Not in the API yet: downloading a sent file (Figma has a download button).
              <ul
                aria-label="Attachments"
                className="flex w-full flex-wrap items-center gap-[4px] py-[6px] pr-[16px] pl-[2px]"
              >
                {message.attachments.map((file) => (
                  <li key={file.id} title={formatFileSize(file.sizeBytes)}>
                    <FileUploadedItem fileName={file.filename} fileType={attachmentFormat(file)} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {canAct ? (
            // Figma also has Forward and Add to Task, which the API can't do yet.
            <div className="flex items-start gap-[7px] pt-[10px]">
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
              {message.status === 'scheduled' ? (
                // Not in Figma: a scheduled email can still be stopped.
                <TextButton
                  size="md"
                  bold
                  wrapped
                  underline="never"
                  disabled={cancelling}
                  onClick={onCancel}
                >
                  Cancel this email
                </TextButton>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </li>
  )
}

/** The newest email in a thread starts open; the others are a click away. */
function useOpenEmails(): [
  (thread: EmailThread, id: string) => boolean,
  (id: string, open: boolean) => void,
] {
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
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
  onCompose,
  onCloseDraft,
  onSent,
  onSchedule,
  onNotify,
  onToast,
  onError,
  messages,
  failed,
}: CandidateCommunicationsProps & {
  messages: Message[] | undefined
  failed: boolean
}): ReactElement {
  const cancel = useCancelApplicationEmail(jobId, appId)
  const [query, setQuery] = useState('')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [poppedOut, setPoppedOut] = useState(false)
  const [isOpen, setOpen] = useOpenEmails()

  if (failed) return <Failed what="the emails" />
  if (!messages) return <p className="text-body-s text-text-secondary">Loading…</p>

  const threads = emailThreads(messages)
  const writingNew = draft !== null && draft.replyTo === undefined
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
  const selected = threads.find((thread) => thread.key === selectedKey) ?? threads[0]
  const docked = writingNew && !poppedOut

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
        onSent={(message) => {
          setPoppedOut(false)
          onSent(message)
        }}
        onDiscard={() => {
          setPoppedOut(false)
          onCloseDraft()
        }}
        onToast={onToast}
      />
    )
  }

  return (
    <div className="flex min-h-[424px] w-full items-stretch">
      <div className="flex w-[202px] shrink-0 flex-col gap-[16px]">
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
              <li aria-label="New mail">
                <SidebarItem loading />
              </li>
            ) : null}
            {shown.map((thread) => (
              <li key={thread.key}>
                <SidebarItem
                  label={thread.subject || '(No subject)'}
                  active={!docked && thread.key === selected?.key}
                  onClick={() => {
                    setSelectedKey(thread.key)
                    // Not in Figma: the draft moves out of the way, so the thread shows.
                    if (writingNew) setPoppedOut(true)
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
      <div className="flex w-[21px] shrink-0 justify-center">
        <Divider orientation="vertical" width="hairline" />
      </div>
      <div className="relative min-w-0 flex-1">
        {docked ? (
          composer(threads.length > 0 ? 'card' : 'plain')
        ) : selected ? (
          <div className="flex flex-col gap-[10px] pt-[6px]">
            <h3 className="px-[14px] py-[3px] text-body-s leading-19_5 font-semibold text-text-primary">
              {selected.subject || '(No subject)'}
            </h3>
            <ul
              aria-label={`Emails about ${selected.subject || 'no subject'}`}
              className="flex flex-col gap-[10px]"
            >
              {selected.messages.map((message) => (
                <EmailRow key={message.id}>
                  <EmailItem
                    message={message}
                    open={isOpen(selected, message.id)}
                    onToggle={() => setOpen(message.id, !isOpen(selected, message.id))}
                    candidateName={candidateName}
                    canAct={canAct}
                    replying={draft?.replyTo === selected.subject}
                    onReply={() => onCompose(selected.subject)}
                    onSchedule={() => onSchedule()}
                    cancelling={cancel.isPending}
                    onCancel={() =>
                      cancel.mutate(message.id, {
                        onSuccess: () => onNotify('Scheduled email cancelled'),
                        onError,
                      })
                    }
                  />
                </EmailRow>
              ))}
            </ul>
            {draft?.replyTo !== undefined && draft.replyTo === selected.subject
              ? composer('card', selected.subject)
              : null}
          </div>
        ) : null}
        {writingNew && poppedOut ? (
          // Figma's Pop-out (10670:731627): 544px, over the thread, 21px down.
          <div className="absolute top-[21px] right-0 z-10 w-[544px] max-w-full">
            {composer('card')}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** A hairline above each email, as Figma's thread has (10670:731052). */
function EmailRow({ children }: { children: ReactNode }): ReactElement {
  return (
    <>
      <li aria-hidden="true" className="flex">
        <Divider width="hairline" />
      </li>
      {children}
    </>
  )
}

function EventsPane({
  jobId,
  appId,
  canAct,
  onSchedule,
  onNotify,
  onError,
  items,
  failed,
}: CandidateCommunicationsProps & {
  items: Interview[] | undefined
  failed: boolean
}): ReactElement {
  const { close } = useInterviewActions(jobId, appId)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [notify, setNotify] = useState(true)

  if (failed) return <Failed what="the interviews" />
  if (!items) return <p className="text-body-s text-text-secondary">Loading…</p>
  if (items.length === 0) {
    return (
      <Empty
        icon="calendar-days-solid"
        title="No event yet"
        text="Schedule calls and interview will show here."
        action={
          canAct ? (
            <Button variant="secondary" accent="blue" size="sm" onClick={() => onSchedule()}>
              Create an event
            </Button>
          ) : undefined
        }
      />
    )
  }

  return (
    <div className="flex flex-col gap-[12px]">
      {canAct ? (
        <Button variant="secondary" size="sm" className="w-fit" onClick={() => onSchedule()}>
          Schedule interview
        </Button>
      ) : null}
      <ul className="flex flex-col gap-[10px]">
        {items.map((item) => {
          const open = item.status === 'scheduled'
          return (
            <li
              key={item.id}
              className="flex flex-col gap-[8px] rounded-lg-10 p-[12px] outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
            >
              <div className="flex items-center justify-between gap-[12px]">
                <p className="text-body-s font-medium text-text-primary">
                  {formatInterviewTime(item.startsAt, item.durationMinutes, item.timezone)}
                </p>
                <span
                  className={`text-body-xs capitalize ${item.status === 'completed' ? 'text-text-success' : item.status === 'cancelled' ? 'text-text-tertiary' : 'text-text-secondary'}`}
                >
                  {item.status}
                </span>
              </div>
              <p className="flex items-center gap-[4px] text-body-xs text-text-secondary">
                <DashboardIcon
                  name={
                    item.kind === 'video'
                      ? 'video-camera-solid'
                      : item.kind === 'phone'
                        ? 'phone-solid'
                        : 'map-pin-solid'
                  }
                  size={11}
                />
                {item.kind === 'video' && item.location.startsWith('https://') ? (
                  <a
                    href={item.location}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Join the call
                  </a>
                ) : (
                  <span>{item.location || (item.kind === 'phone' ? 'Phone call' : '')}</span>
                )}
                <span>· {item.timezone.replace(/_/g, ' ')}</span>
              </p>
              {item.notes ? (
                <p className="text-body-xs whitespace-pre-wrap text-text-secondary">{item.notes}</p>
              ) : null}
              {open && canAct ? (
                cancelling === item.id ? (
                  <div className="flex flex-wrap items-center gap-[12px]">
                    <Checkbox
                      label="Tell the candidate"
                      checked={notify}
                      onChange={(event) => setNotify(event.target.checked)}
                    />
                    <Button
                      variant="primary"
                      accent="red"
                      size="sm"
                      loading={close.isPending}
                      onClick={() =>
                        close.mutate(
                          { id: item.id, action: 'cancel', body: { notify } },
                          {
                            onSuccess: () => {
                              setCancelling(null)
                              onNotify('Interview cancelled')
                            },
                            onError: onError,
                          },
                        )
                      }
                    >
                      Cancel interview
                    </Button>
                    <TextButton size="sm" onClick={() => setCancelling(null)}>
                      Keep it
                    </TextButton>
                  </div>
                ) : (
                  <div className="flex gap-[12px]">
                    <TextButton size="sm" onClick={() => onSchedule(item)}>
                      Reschedule
                    </TextButton>
                    <TextButton
                      size="sm"
                      disabled={close.isPending}
                      onClick={() =>
                        close.mutate(
                          { id: item.id, action: 'complete' },
                          {
                            onSuccess: () => onNotify('Interview marked as held'),
                            onError: onError,
                          },
                        )
                      }
                    >
                      Mark as held
                    </TextButton>
                    <TextButton size="sm" onClick={() => setCancelling(item.id)}>
                      Cancel
                    </TextButton>
                  </div>
                )
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function OffersPane({
  jobId,
  appId,
  canAct,
  canOffer,
  onOffer,
  onNotify,
  onError,
  items,
  failed,
}: CandidateCommunicationsProps & { items: Offer[] | undefined; failed: boolean }): ReactElement {
  const { send, withdraw } = useOfferActions(jobId, appId)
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
  const newOffer =
    canAct && canOffer && !hasLive ? (
      <Button variant="secondary" size="sm" className="w-fit" onClick={() => onOffer()}>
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
              {canAct && offer.status === 'draft' ? (
                <>
                  <TextButton size="sm" onClick={() => onOffer(offer)}>
                    Edit
                  </TextButton>
                  <TextButton
                    size="sm"
                    disabled={send.isPending}
                    onClick={() =>
                      send.mutate(
                        { id: offer.id },
                        { onSuccess: () => onNotify('Offer sent'), onError: onError },
                      )
                    }
                  >
                    Send
                  </TextButton>
                </>
              ) : null}
              {canAct && (offer.status === 'sent' || offer.status === 'viewed') ? (
                <TextButton
                  size="sm"
                  disabled={send.isPending}
                  onClick={() =>
                    send.mutate(
                      { id: offer.id },
                      { onSuccess: () => onNotify('Offer sent again'), onError: onError },
                    )
                  }
                >
                  Resend
                </TextButton>
              ) : null}
              {canAct && isLiveOffer(offer) ? (
                <TextButton
                  size="sm"
                  disabled={withdraw.isPending}
                  onClick={() =>
                    withdraw.mutate(offer.id, {
                      onSuccess: () => onNotify('Offer withdrawn'),
                      onError: onError,
                    })
                  }
                >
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
    </div>
  )
}

export { CandidateCommunications }
export type { CandidateCommunicationsProps, CommsTab }
