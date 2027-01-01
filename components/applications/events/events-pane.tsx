'use client'

import { useEffect, useState, type ReactElement, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Divider, TextButton } from '@/components/ui'
import { EventRow, type EventAttendee } from '@/components/ui/event-row'
import { contactFromAnswers } from '@/lib/applications/contact'
import {
  availabilitySummary,
  bookingLinkBody,
  bookingUrl,
  defaultAvailability,
  eventBody,
  eventStatus,
  groupEvents,
  freeSlug,
  isBookingSlug,
} from '@/lib/applications/events'
import { browserZone } from '@/lib/applications/time'
import { apiMessage, colourFor } from '@/lib/jobs/api'
import { useBookingActions, useInterviewActions } from '@/lib/mutations'
import {
  useApplication,
  useAvailability,
  useBookingLinks,
  useHiringMe,
  usePeople,
  useSentLinks,
} from '@/lib/queries'

import { AvailabilityDialog } from './availability-dialog'
import { BookingLinkDialog } from './booking-link-dialog'
import { BookingRow } from './booking-row'
import { CancelDialog } from './cancel-dialog'
import { EventForm, type EventFormMode } from './event-form'
import { BookingMailDialog, ChooseLinkDialog } from './send-link-dialogs'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { Interview } from '@/lib/applications/communications'
import type { BookingLink, BookingLinkBody, SentLink } from '@/lib/applications/events'
import type { JobManager } from '@/lib/jobs/types'

/** What the person asked to do; the panel checks their calendar is connected first. */
type EventTask =
  | { kind: 'form'; mode: EventFormMode; event?: Interview }
  /** Sends a booking link, setting the hours and the first link up on the way. */
  | { kind: 'book' }
  | { kind: 'hours' }

/** The step a task has got to, for the dialogs that follow one another. */
type Step =
  | { kind: 'hours' }
  | { kind: 'link' }
  | { kind: 'choose' }
  | { kind: 'mail'; link: BookingLink }

/** The dialogs a row opens. */
type RowDialog =
  | { kind: 'cancel-event'; event: Interview }
  | { kind: 'cancel-link'; sent: SentLink }
  | { kind: 'edit-link'; link: BookingLink }

interface EventsPaneProps {
  jobId: string
  appId: string
  candidateName: string
  jobTitle: string
  canAct: boolean
  items: Interview[] | undefined
  failed: ReactNode
  empty: (create: () => void) => ReactNode
  /** Sending from their own mailbox, which can copy others in. */
  withCcAndBcc: boolean
  task: EventTask | null
  onTask: (task: EventTask | null) => void
  onToast: (toast: Omit<JobToastState, 'id'>) => void
  onError: (cause: unknown) => void
}

const firstName = (name: string): string => name.trim().split(/\s+/)[0] || 'the candidate'

/** Figma's section: a small label, which opens and closes Past and Cancelled. */
function Section({
  title,
  count,
  children,
}: {
  title: string
  /** Set for a section that starts closed. */
  count?: number
  children: ReactNode
}): ReactElement {
  const [open, setOpen] = useState(count === undefined)
  const label = 'pl-[3px] text-body-xs font-medium-550 text-trim-cap text-text-tertiary'
  return (
    <section aria-label={title} className="flex flex-col gap-[20px] py-[14px]">
      {count === undefined ? (
        <h4 className={label}>{title}</h4>
      ) : (
        <h4 className="flex">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            // Not in Figma: a taller target than the 10px label, and the hover.
            className={`relative flex items-center gap-[4px] outline-none after:absolute after:-inset-x-[4px] after:-inset-y-[8px] after:rounded-sm-7 hover:text-text-secondary focus-visible:after:outline-1 focus-visible:after:outline-bg-selection-controls-selected ${label}`}
          >
            {title} ({count})
            <span
              className={`inline-flex transition-[rotate] duration-150 ease-out-strong motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}
            >
              <DashboardIcon name="chev-right-solid" size={10} />
            </span>
          </button>
        </h4>
      )}
      {/* Figma 12289:173371: the rows sit on the line, the date tile 8px in. */}
      {open ? <div className="flex flex-col gap-[6px]">{children}</div> : null}
    </section>
  )
}

/** The calls, interviews and meetings with one candidate (Figma 12289:338106). */
function EventsPane({
  jobId,
  appId,
  candidateName,
  jobTitle,
  canAct,
  items,
  failed,
  empty,
  withCcAndBcc,
  task,
  onTask,
  onToast,
  onError,
}: EventsPaneProps): ReactElement {
  const { schedule, update, close, followUp } = useInterviewActions(jobId, appId)
  const { saveHours, createLink, updateLink, change } = useBookingActions(jobId, appId)
  const sentLinks = useSentLinks(jobId, appId)
  // Null where the API has none yet (staging): then booking isn't offered.
  const full = Boolean(sentLinks.data)
  const links = useBookingLinks(full)
  const hours = useAvailability(full)
  const people = usePeople()
  const me = useHiringMe()
  const application = useApplication(jobId, appId)
  const phone = contactFromAnswers(application.data?.answers ?? []).phone

  const [step, setStep] = useState<Step | null>(null)
  const [dialog, setDialog] = useState<RowDialog | null>(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => new Date())
  // An event moves to Past while the panel is open.
  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(tick)
  }, [])

  const bookingReady = links.data !== undefined && hours.data !== undefined
  // Sending a link starts where the person left off: hours, then a link, then which one.
  const current: Step | null =
    task?.kind === 'hours'
      ? { kind: 'hours' }
      : task?.kind === 'book' && bookingReady
        ? (step ??
          (hours.data === null
            ? { kind: 'hours' }
            : links.data?.length
              ? { kind: 'choose' }
              : { kind: 'link' }))
        : null

  function go(next: Step | null): void {
    setError('')
    setStep(next)
    if (!next) onTask(null)
  }
  const said = (cause: unknown): void =>
    setError(apiMessage(cause, 'That did not go through. Try again.'))

  function copy(text: string, message: string): void {
    void navigator.clipboard
      .writeText(text)
      .then(() => onToast({ kind: 'undoable', message }), onError)
  }

  /** Undo for something the server did: the opposite call. */
  const undoWith = (undo: () => void) => (full ? undo : undefined)

  function saved(mode: EventFormMode, before: Interview | undefined, event: Interview): void {
    onTask(null)
    onToast({
      kind: 'done',
      message:
        mode === 'edit'
          ? 'Changes sent'
          : mode === 'again'
            ? 'Invite sent'
            : 'Calendar Invite sent',
      onUndo:
        mode === 'edit' && before
          ? () => update.mutate({ id: event.id, body: eventBody(before, full) }, { onError })
          : () =>
              close.mutate(
                { id: event.id, action: 'cancel', body: { notify: event.type !== 'internal' } },
                { onError },
              ),
    })
  }

  function cancelEvent(event: Interview, note: string): void {
    close.mutate(
      {
        id: event.id,
        action: 'cancel',
        body: { note: note || undefined, notify: event.type !== 'internal' },
      },
      {
        onSuccess: () => {
          setDialog(null)
          onToast({
            kind: 'done',
            message: 'Event cancelled',
            onUndo: undoWith(() =>
              followUp.mutate({ id: event.id, action: 'restore' }, { onError }),
            ),
          })
        },
        onError: (cause) => {
          setDialog(null)
          onError(cause)
        },
      },
    )
  }

  function cancelLink(sent: SentLink, note: string): void {
    change.mutate(
      { id: sent.id, action: 'cancel', note: note || undefined },
      {
        onSuccess: () => {
          setDialog(null)
          onToast({
            kind: 'done',
            message: 'Link Cancelled',
            onUndo: () => change.mutate({ id: sent.id, action: 'restore' }, { onError }),
          })
        },
        onError: (cause) => {
          setDialog(null)
          onError(cause)
        },
      },
    )
  }

  const slugs = (links.data ?? []).map((link) => link.slug)

  function newLinkBody(): BookingLinkBody {
    const company = me.data?.company_name ?? ''
    const slug = `${company} ${jobTitle}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    return {
      title: [company, jobTitle, 'Interview'].filter(Boolean).join(' '),
      description: '',
      // Their second link for a job would have the first one's address.
      slug: freeSlug(isBookingSlug(slug) ? slug : 'interview', slugs),
      provider: 'google_meet',
      duration_minutes: 30,
      buffer_minutes: 30,
    }
  }

  function row(event: Interview, group: 'upcoming' | 'past' | 'cancelled'): ReactElement {
    const link = event.kind === 'video' ? event.location : ''
    const acts = canAct && group === 'upcoming'
    const callNumber = event.type === 'phone' ? phone : ''
    return (
      <EventRow
        key={event.id}
        title={event.title}
        startsAt={event.startsAt}
        endsAt={
          event.endsAt ||
          new Date(Date.parse(event.startsAt) + event.durationMinutes * 60_000).toISOString()
        }
        now={now}
        status={eventStatus(event)}
        // Nobody joins or calls a meeting that is over or off.
        meetingUrl={group === 'upcoming' ? link || undefined : undefined}
        location={group === 'upcoming' && link ? undefined : event.location || undefined}
        phone={callNumber || undefined}
        onCopyPhone={
          callNumber && group === 'upcoming' ? () => copy(callNumber, 'Number copied') : undefined
        }
        attendees={attendeesOf(event, people.data ?? [], candidateName, me.data?.user_id)}
        description={event.notes || undefined}
        onEdit={acts ? () => onTask({ kind: 'form', mode: 'edit', event }) : undefined}
        onCopyLink={acts && link ? () => copy(link, 'Link copied') : undefined}
        onSendReminder={
          acts && full
            ? () =>
                followUp.mutate(
                  { id: event.id, action: 'remind' },
                  {
                    onSuccess: () => onToast({ kind: 'done', message: 'Reminder sent' }),
                    onError,
                  },
                )
            : undefined
        }
        onCancelEvent={acts ? () => setDialog({ kind: 'cancel-event', event }) : undefined}
        onScheduleAgain={
          canAct && group === 'cancelled'
            ? () => onTask({ kind: 'form', mode: 'again', event })
            : undefined
        }
      />
    )
  }

  if (failed) return <>{failed}</>
  if (!items) return <p className="text-body-s text-text-secondary">Loading…</p>

  const groups = groupEvents(items, now)
  const waiting = (sentLinks.data ?? []).filter((sent) => sent.status === 'sent')
  const nothing = items.length === 0 && waiting.length === 0
  const create = (): void => onTask({ kind: 'form', mode: 'create' })

  return (
    <div className="relative flex flex-col gap-[10px]">
      {nothing ? null : (
        <>
          <div className="flex min-h-[34px] flex-wrap items-end justify-between gap-[10px]">
            <div className="flex flex-col gap-[10px] py-[3px]">
              <h3 className="text-body-s font-semibold text-trim-cap text-text-primary">Events</h3>
              <p className="text-body-xs text-trim-cap text-text-tertiary">
                See upcoming and past events
              </p>
            </div>
            {canAct ? (
              <div className="flex flex-wrap items-center gap-[2px]">
                <TextButton
                  size="sm"
                  wrapped
                  underline="never"
                  iconLeft={<DashboardIcon name="calendar-solid" size={10} />}
                  onClick={create}
                >
                  Create event
                </TextButton>
                {full ? (
                  <>
                    <TextButton
                      size="sm"
                      wrapped
                      underline="never"
                      iconLeft={<DashboardIcon name="link-solid" size={10} />}
                      onClick={() => onTask({ kind: 'book' })}
                    >
                      Send booking link
                    </TextButton>
                    <TextButton
                      size="sm"
                      wrapped
                      underline="never"
                      iconLeft={<DashboardIcon name="pencil-square-solid" size={10} />}
                      onClick={() => onTask({ kind: 'hours' })}
                    >
                      Edit availability
                    </TextButton>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
          <Divider padded />
        </>
      )}
      {/* Under the heading, over the list, open or minimised (the user's call,
          30 Dec). Always the same child here, so what's typed stays if the
          first event arrives meanwhile. */}
      {task?.kind === 'form' ? (
        <EventForm
          key={`${task.mode}:${task.event?.id ?? ''}`}
          jobId={jobId}
          appId={appId}
          candidateName={candidateName}
          mode={task.mode}
          event={task.event}
          full={full}
          onSaved={(event) => saved(task.mode, task.event, event)}
          onClose={() => onTask(null)}
        />
      ) : null}
      {nothing ? (
        task?.kind === 'form' ? null : (
          empty(create)
        )
      ) : (
        <>
          {groups.upcoming.length + waiting.length > 0 ? (
            <Section title="Upcoming">
              {waiting.map((sent) => (
                <BookingRow
                  key={sent.id}
                  sent={sent}
                  now={now}
                  canAct={canAct}
                  onCopy={() => copy(bookingUrl(sent.link), 'Link copied')}
                  onEdit={() => {
                    setError('')
                    setDialog({ kind: 'edit-link', link: sent.link })
                  }}
                  onRemind={() =>
                    change.mutate(
                      { id: sent.id, action: 'remind' },
                      {
                        onSuccess: () => onToast({ kind: 'done', message: 'Reminder sent' }),
                        onError,
                      },
                    )
                  }
                  onCancel={() => setDialog({ kind: 'cancel-link', sent })}
                />
              ))}
              {groups.upcoming.map((event) => row(event, 'upcoming'))}
            </Section>
          ) : null}
          {(['past', 'cancelled'] as const).map((group, index) =>
            groups[group].length > 0 ? (
              <div key={group}>
                {(index > 0 && groups.past.length > 0) ||
                groups.upcoming.length + waiting.length > 0 ? (
                  // No line between the groups (the user's call, 29 Dec), but the
                  // same space, so an invisible divider holds it.
                  <div className="px-[14px]" aria-hidden="true">
                    <Divider padded className="invisible" />
                  </div>
                ) : null}
                <Section
                  title={group === 'past' ? 'Past' : 'Cancelled'}
                  count={groups[group].length}
                >
                  {groups[group].map((event) => row(event, group))}
                </Section>
              </div>
            ) : null,
          )}
        </>
      )}

      {current?.kind === 'hours' && hours.data !== undefined ? (
        <AvailabilityDialog
          initial={hours.data ?? defaultAvailability(browserZone())}
          saveLabel={task?.kind === 'book' ? 'Save and continue' : 'Save Changes'}
          saving={saveHours.isPending}
          error={error}
          onSave={(next) =>
            saveHours.mutate(next, {
              onSuccess: () => {
                if (task?.kind === 'book') {
                  go({ kind: 'link' })
                  return
                }
                const before = hours.data
                go(null)
                onToast({
                  kind: 'done',
                  message: 'Edit saved',
                  onUndo: before ? () => saveHours.mutate(before, { onError }) : undefined,
                })
              },
              onError: said,
            })
          }
          onClose={() => go(null)}
        />
      ) : current?.kind === 'link' ? (
        <BookingLinkDialog
          mode="create"
          initial={newLinkBody()}
          taken={slugs}
          hours={hours.data ? availabilitySummary(hours.data) : ''}
          onEditHours={() => go({ kind: 'hours' })}
          saving={createLink.isPending}
          error={error}
          onSave={(body) =>
            createLink.mutate(body, {
              onSuccess: (link) => go({ kind: 'mail', link }),
              onError: said,
            })
          }
          onBack={() => go(links.data?.length ? { kind: 'choose' } : { kind: 'hours' })}
          onClose={() => go(null)}
          onCopied={() => onToast({ kind: 'undoable', message: 'Link copied' })}
        />
      ) : current?.kind === 'choose' ? (
        <ChooseLinkDialog
          links={links.data ?? []}
          onCreate={() => go({ kind: 'link' })}
          onContinue={(link) => go({ kind: 'mail', link })}
          onClose={() => go(null)}
        />
      ) : current?.kind === 'mail' ? (
        <BookingMailDialog
          jobId={jobId}
          appId={appId}
          candidateName={candidateName}
          link={current.link}
          withCcAndBcc={withCcAndBcc}
          onBack={() => go({ kind: 'choose' })}
          onToast={onToast}
          onSent={(sentId) => {
            go(null)
            onToast({
              kind: 'done',
              message: 'Booking link sent',
              onUndo: () => change.mutate({ id: sentId, action: 'cancel' }, { onError }),
            })
          }}
          onClose={() => go(null)}
        />
      ) : null}

      {dialog?.kind === 'cancel-event' ? (
        <CancelDialog
          what="event"
          to={dialog.event.type === 'internal' ? 'attendees' : firstName(candidateName)}
          pending={close.isPending}
          onConfirm={(reason) => cancelEvent(dialog.event, reason)}
          onClose={() => setDialog(null)}
        />
      ) : dialog?.kind === 'cancel-link' ? (
        <CancelDialog
          what="link"
          to={firstName(candidateName)}
          pending={change.isPending}
          onConfirm={(reason) => cancelLink(dialog.sent, reason)}
          onClose={() => setDialog(null)}
        />
      ) : dialog?.kind === 'edit-link' ? (
        <BookingLinkDialog
          mode="edit"
          initial={bookingLinkBody(dialog.link)}
          taken={slugs.filter((slug) => slug !== dialog.link.slug)}
          saving={updateLink.isPending}
          error={error}
          onSave={(body) => {
            const before = dialog.link
            updateLink.mutate(
              { id: before.id, body },
              {
                onSuccess: () => {
                  setDialog(null)
                  onToast({
                    kind: 'done',
                    message: 'Edit saved',
                    onUndo: () =>
                      updateLink.mutate(
                        { id: before.id, body: bookingLinkBody(before) },
                        { onError },
                      ),
                  })
                },
                onError: said,
              },
            )
          }}
          onBack={() => setDialog(null)}
          onClose={() => setDialog(null)}
          onCopied={() => onToast({ kind: 'undoable', message: 'Link copied' })}
        />
      ) : null}
      {/* Creating is only pending inside the form, which shows it itself. */}
      <span className="sr-only" role="status">
        {schedule.isPending ? 'Sending' : ''}
      </span>
    </div>
  )
}

/** Everyone on an event, as its row lists them; from the interviewers where the API has no attendees. */
function attendeesOf(
  event: Interview,
  people: ReadonlyArray<JobManager>,
  candidateName: string,
  myId: string | undefined,
): EventAttendee[] {
  const draw = (person: Pick<JobManager, 'name' | 'colour' | 'avatarUrl'>) => (
    <PersonAvatar person={person} size={24} circular />
  )
  const candidate = { name: candidateName, colour: 'green' as const }
  if (event.attendees.length === 0) {
    const team = event.interviewerIds
      .map((id) => people.find((person) => person.id === id))
      .filter((person) => person !== undefined)
    return [
      // A meeting of the team, which the candidate isn't told about.
      ...(event.type === 'internal'
        ? []
        : [{ id: 'candidate', name: candidateName, role: 'Candidate', avatar: draw(candidate) }]),
      ...team.map((person) => ({
        id: person.id ?? person.name,
        name: person.name,
        role: person.team,
        avatar: draw(person),
      })),
    ]
  }
  return event.attendees.map((item) => {
    const known = people.find((person) => person.id === item.userId)
    const person =
      item.role === 'candidate'
        ? candidate
        : (known ?? {
            name: item.name || item.email,
            colour: colourFor(item.userId || item.email),
          })
    const role = {
      candidate: 'Candidate',
      organizer: item.userId === myId ? 'Organiser, you' : 'Organiser',
      member: known?.team,
      guest: 'Guest',
    }[item.role]
    return {
      id: item.userId || item.email || item.role,
      name: person.name,
      role,
      avatar: draw(person),
      reply: item.reply || undefined,
    }
  })
}

export { EventsPane }
export type { EventTask }
