'use client'

import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'

import { AssignedPeople } from '@/components/applications/assigned-people'
import {
  Attachments,
  Resume,
  SectionTitle,
  findResume,
  openApplicationFile,
} from '@/components/applications/candidate-files'
import { LINK_META } from '@/components/applications/candidate-links'
import { waitingRejection } from '@/components/applications/reengage-menu'
import { ScheduledEmailDialog } from '@/components/applications/scheduled-email-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Divider, IconButton, ListItemButton, ListItemDefault, TextButton } from '@/components/ui'
import { Skeleton } from '@/components/ui/skeleton'
import { Status } from '@/components/ui/status'
import { bodyOf } from '@/lib/applications/communications'
import { contactFromAnswers, type CandidateLink } from '@/lib/applications/contact'
import { formatDate, formatDateTime, formatTime } from '@/lib/dates'
import { marketName } from '@/lib/markets'
import {
  useCancelApplicationEmail,
  useEditScheduledEmail,
  useSendApplicationEmail,
} from '@/lib/mutations'
import {
  useApplicationEmails,
  useApplicationInterviews,
  useMailbox,
  usePeople,
} from '@/lib/queries'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { ApplicantDetail, ApplicantLink } from '@/lib/applications/api'
import type { Interview, Message } from '@/lib/applications/communications'

const NEXT_UP_KIND: Record<Interview['kind'], string> = {
  phone: 'Call',
  // Not in Figma, which only draws a call.
  video: 'Video call',
  onsite: 'Interview',
}

/**
 * Figma's Next up line, "Call on 12/12/25 at 11:00 - 11:30 AM.", written the
 * app's one way (lib/dates): "Call on 31 Dec 2026 at 10:30 – 11:30." Not in
 * Figma: its US date and 12-hour clock (22 Dec). (Figma also has two spaces
 * after "on"; this has one.)
 */
function nextUpText(interview: Interview): string {
  const start = new Date(interview.startsAt)
  if (Number.isNaN(start.getTime())) return ''
  const end = new Date(
    interview.endsAt || start.getTime() + (interview.durationMinutes || 30) * 60_000,
  )
  const time = `${formatTime(start)} – ${formatTime(end)}`
  return `${NEXT_UP_KIND[interview.kind] ?? 'Interview'} on ${formatDate(start)} at ${time}.`
}

/** The soonest interview still to come, or none. */
function nextInterview(items: ReadonlyArray<Interview>, now: number): Interview | undefined {
  return items
    .filter((item) => item.status === 'scheduled' && Date.parse(item.endsAt || item.startsAt) > now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0]
}

/**
 * Figma's "Email sends tomorrow 9am" (11311:252027), in the app's 24-hour
 * clock: "Email sends tomorrow 09:00". A later day has no year, as an email goes
 * within 90 days and the row has to show the time.
 */
function emailSendsText(scheduledAt: string, now: number): string {
  const at = new Date(scheduledAt)
  const day = (offset: number): string => {
    const date = new Date(now)
    date.setDate(date.getDate() + offset)
    return date.toDateString()
  }
  const when =
    at.toDateString() === day(0)
      ? 'today'
      : at.toDateString() === day(1)
        ? 'tomorrow'
        : formatDate(at).slice(0, 6)
  return `Email sends ${when} ${formatTime(at)}`
}

/** The API's links and any the candidate typed into an answer, each once. */
function candidateLinks(
  fromApi: ReadonlyArray<ApplicantLink>,
  fromAnswers: ReadonlyArray<CandidateLink>,
): ApplicantLink[] {
  const seen = new Set<string>()
  const links: ApplicantLink[] = []
  for (const link of [...fromApi, ...fromAnswers]) {
    const key = link.url
      .replace(/^https?:\/\/(www\.)?/i, '')
      .replace(/\/$/, '')
      .toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    links.push(link)
  }
  return links
}

/** Figma's order for the profile buttons: LinkedIn, Twitter (X), GitHub. */
const PROFILE_ORDER: ReadonlyArray<ApplicantLink['kind']> = ['linkedin', 'x', 'github']

function toUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

/** How long the Copy button shows it has copied before the copy icon returns. */
const COPIED_MS = 1500

/**
 * The copy icon, turning into a clipboard with a tick once copied: the two sit on top of each
 * other and cross over (fade, scale), so a quick second click never makes them
 * jump. With reduced motion they only fade. Not in Figma: the user's call (22 Dec).
 */
function CopyIcon({ copied }: { copied: boolean }): ReactElement {
  const icon = (shown: boolean): string =>
    `col-start-1 row-start-1 inline-flex transition-[opacity,scale] duration-[160ms] ease-out-strong motion-reduce:scale-100 ${
      shown ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
    }`
  return (
    <span className="inline-grid" data-copied={copied}>
      <span className={icon(!copied)}>
        <DashboardIcon name="document-duplicate-solid" size={14} />
      </span>
      <span className={icon(copied)}>
        <DashboardIcon name="clipboard-document-check-solid" size={14} />
      </span>
    </span>
  )
}

/**
 * Figma's List Item/Button hover button (2336:64713): a 24px light-w-hover
 * IconButton at the row's end, with no tooltip. The icon and the copying are
 * the code's own; Figma's button has a placeholder.
 */
function CopyButton({
  value,
  what,
  onNotify,
}: {
  value: string
  /** "phone number", "email address", "link". */
  what: string
  onNotify?: (message: string) => void
}): ReactElement {
  const label = `Copy ${what}`
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <IconButton
      variant="light-w-hover"
      size="sm"
      aria-label={label}
      icon={<CopyIcon copied={copied} />}
      onClick={() => {
        void navigator.clipboard.writeText(value).then(
          () => {
            setCopied(true)
            clearTimeout(timer.current)
            timer.current = setTimeout(() => setCopied(false), COPIED_MS)
            onNotify?.(`${what.charAt(0).toUpperCase()}${what.slice(1)} copied`)
          },
          () => onNotify?.(`Couldn’t copy the ${what}`),
        )
      }}
    />
  )
}

/**
 * A block of the right-hand column (Figma 10670:729730): 12px in, 10px down,
 * its 11px title 6px further in, and 12px to what's under it.
 */
function Block({ title, children }: { title: string; children?: ReactNode }): ReactElement {
  return (
    <section className="flex flex-col gap-[12px] px-[12px] py-[10px]">
      <h3 className="px-[6px] text-caption-m text-text-secondary">
        <span className="block text-trim-cap">{title}</span>
      </h3>
      {children}
    </section>
  )
}

/** Figma's line between the blocks: a 1px Divider, 18px in and 10px clear. */
function BlockDivider(): ReactElement {
  return (
    <div className="px-[18px] py-[10px]">
      <Divider />
    </div>
  )
}

/** "Submitted Oct 16, 2026 9:34 AM": 11px text/Tetiary after a 10px clock, 4px apart. */
function Submitted({ at }: { at: string }): ReactElement {
  return (
    <p className="flex items-center gap-[4px] text-caption-m text-text-tertiary">
      <DashboardIcon name="clock-outline" size={10} />
      <span className="text-trim-cap">Submitted {formatDateTime(at)}</span>
    </p>
  )
}

/**
 * Not in Figma: the Overview's shape while it loads, on the same two columns,
 * so the answers and details arrive in place.
 */
function CandidateOverviewLoading(): ReactElement {
  return (
    <div
      aria-busy="true"
      aria-label="Loading application"
      role="status"
      className="flex gap-[44px] @max-[640px]:flex-col @max-[640px]:gap-[24px]"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-[28px] p-[12px]">
        <Skeleton className="h-[14px] w-[150px]" />
        <div className="flex max-w-[700px] flex-col gap-[32px]">
          {['w-[60%]', 'w-[80%]', 'w-[30%]'].map((width) => (
            <div key={width} className="flex flex-col gap-[24px]">
              <Skeleton className="h-[10px] w-[140px]" />
              <Skeleton className={`h-[14px] ${width}`} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex w-[301px] shrink-0 flex-col gap-[20px] px-[18px] py-[10px] @max-[640px]:w-full">
        <Skeleton className="h-[10px] w-[80px]" />
        <Skeleton className="h-[14px] w-[130px]" />
        <Skeleton className="h-[14px] w-[180px]" />
        <Skeleton className="h-[14px] w-[160px]" />
      </div>
    </div>
  )
}

interface CandidateOverviewProps {
  jobId: string
  detail: ApplicantDetail
  onError: (cause: unknown) => void
  /** Opens the Communications tab, where the interviews are. */
  onOpenEvents?: () => void
  /** Opens a scheduled email in the Communications tab. */
  onOpenEmail?: (messageId: string) => void
  /** Why they were disqualified, in words, over the email that tells them. */
  disqualifyReason?: string
  /** A toast with an Undo, e.g. "Email deleted". */
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
  /** Opens the email composer. Without it the email row only shows the address. */
  onCompose?: () => void
  /** Whether the plus under Assigned shows, to add or remove people. */
  canAssign?: boolean
  /** A short message, e.g. "Email address copied". */
  onNotify?: (message: string) => void
}

/**
 * The Overview tab: the screening answers and the resume on the left, and the
 * contact details, location and work authorisation on the right. Next up is
 * the soonest interview still to come, and isn't there when none is. "Add more info" is drawn with nothing
 * behind it yet; Assigned keeps its people in this browser, as the API has no assignees.
 */
function CandidateOverview({
  jobId,
  detail,
  onError,
  onOpenEvents,
  onOpenEmail,
  disqualifyReason = '',
  onToast,
  onCompose,
  canAssign = false,
  onNotify,
}: CandidateOverviewProps): ReactElement {
  const interviews = useApplicationInterviews(jobId, detail.id)
  const people = usePeople()
  // When the panel opened: what counts as still to come.
  const [openedAt] = useState(() => Date.now())
  const next = nextInterview(interviews.data ?? [], openedAt)
  const emails = useApplicationEmails(jobId, detail.id)
  const waiting = (emails.data ?? [])
    .filter((message) => message.status === 'scheduled')
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))[0]
  const cancelEmail = useCancelApplicationEmail(jobId, detail.id)
  const sendEmail = useSendApplicationEmail(jobId, detail.id)
  const editEmail = useEditScheduledEmail(jobId, detail.id)
  const mailbox = useMailbox()
  const [editing, setEditing] = useState<Message | null>(null)

  /** Figma's "Email deleted · Undo" (11311:251765): Undo schedules it again. */
  function deleteEmail(message: Message): void {
    cancelEmail.mutate(message.id, {
      onSuccess: () =>
        onToast?.({
          kind: 'done',
          message: 'Email deleted',
          // Its files went with it, so one that had any can't come back whole.
          onUndo: message.attachments.length
            ? undefined
            : () => sendEmail.mutate(bodyOf(message), { onError }),
        }),
      onError,
    })
  }

  /** Not in Figma, which draws no toast once the edit is saved. */
  function emailEdited(before: Message, saved: Message): void {
    setEditing(null)
    onToast?.({
      kind: 'done',
      message: 'Email updated',
      onUndo: before.attachments.length
        ? undefined
        : () => editEmail.mutate({ id: saved.id, body: bodyOf(before) }, { onError }),
    })
  }

  const screening = detail.answers.filter((answer) => answer.section === 'screening')
  const resume = findResume(detail.files)
  const attachments = detail.files.filter((file) => file !== resume)
  const contact = contactFromAnswers(detail.answers)

  const links = candidateLinks(detail.links, contact.links)
  const websites = links.filter((link) => link.kind === 'website')
  const profiles = PROFILE_ORDER.flatMap((kind) => links.filter((link) => link.kind === kind))

  return (
    // Figma 10670:729571: the answers and resume fill the width left of a
    // 301px column, 44px apart. A panel narrower than 640px (a phone) has no
    // room for both: the column goes under them (break-ui, 29 Dec).
    <div className="flex gap-[44px] @max-[640px]:flex-col @max-[640px]:gap-[24px]">
      <div className="flex min-w-0 flex-1 flex-col gap-[44px] pb-[40px]">
        {screening.length > 0 ? (
          // Figma 10670:729573: 12px in; title, answers and Submitted 28px
          // apart; each question 24px above its answer, the pairs 32px apart.
          <section className="flex flex-col gap-[28px] p-[12px]">
            {/* Figma has two spaces in "SCREENING  QUESTIONS"; this has one. */}
            <SectionTitle icon="question-mark-circle-solid" weight="semibold" className="h-[14px]">
              Screening questions
            </SectionTitle>
            <div className="flex max-w-[700px] flex-col gap-[32px]">
              {screening.map((answer) => (
                <div key={answer.questionId} className="flex flex-col gap-[24px]">
                  <p className="text-body-xs leading-19_2 font-medium text-trim-cap-lines text-text-secondary">
                    {answer.label}
                  </p>
                  {answer.fileId ? (
                    // Not in Figma, where every answer is text.
                    <TextButton
                      size="sm"
                      className="self-start"
                      onClick={() =>
                        void openApplicationFile(jobId, detail.id, answer.fileId ?? '').catch(
                          (cause: unknown) => onError(cause),
                        )
                      }
                    >
                      Download
                    </TextButton>
                  ) : (
                    <p className="text-body-l leading-21 font-medium whitespace-pre-line text-trim-cap-lines text-text-primary">
                      {answer.text || '—'}
                    </p>
                  )}
                </div>
              ))}
            </div>
            {detail.submittedAt ? <Submitted at={detail.submittedAt} /> : null}
          </section>
        ) : null}
        {resume ? (
          <Resume
            jobId={jobId}
            appId={detail.id}
            file={resume}
            onError={onError}
            footer={detail.submittedAt ? <Submitted at={detail.submittedAt} /> : null}
          />
        ) : null}
        <Attachments jobId={jobId} appId={detail.id} files={attachments} onError={onError} />
      </div>

      <aside className="flex w-[301px] shrink-0 flex-col py-[5px] @max-[640px]:w-full">
        {/* With nothing coming up, there's no Next up (the user's call, 21 Dec). */}
        {next || waiting ? (
          <>
            <Block title="Next up">
              <div className="flex flex-col gap-[2px]">
                {next ? (
                  <ListItemDefault
                    as="button"
                    onClick={onOpenEvents}
                    mainText={nextUpText(next)}
                    icon={<DashboardIcon name="calendar-solid" size={14} />}
                  />
                ) : null}
                {/* Figma 11311:252027: the pencil edits the email, ✕ deletes it, 2px apart. */}
                {waiting ? (
                  <ListItemButton
                    as={onOpenEmail ? 'row' : 'static'}
                    onClick={() => onOpenEmail?.(waiting.id)}
                    mainText={emailSendsText(waiting.scheduledAt, openedAt)}
                    icon={<DashboardIcon name="envelope-solid" size={14} />}
                    alwaysShowButton
                    button="two"
                    trailingButton={
                      canAssign ? (
                        <IconButton
                          variant="tertiary"
                          size="sm"
                          aria-label="Edit scheduled email"
                          tooltip="Edit"
                          disabled={cancelEmail.isPending}
                          onClick={() => setEditing(waiting)}
                          icon={<DashboardIcon name="pencil-solid" size={14} />}
                        />
                      ) : undefined
                    }
                    trailingButton2={
                      canAssign ? (
                        <IconButton
                          variant="tertiary"
                          size="sm"
                          aria-label="Delete scheduled email"
                          tooltip="Delete"
                          disabled={cancelEmail.isPending}
                          onClick={() => deleteEmail(waiting)}
                          icon={<DashboardIcon name="x-mark-solid" size={14} />}
                        />
                      ) : undefined
                    }
                  />
                ) : null}
              </div>
            </Block>
            <BlockDivider />
          </>
        ) : null}
        <Block title="Contact details">
          {/* Figma: List Item/Button rows 2px apart (phone, email, website),
              then the profiles as 32px light-w-hover IconButtons, 2px apart.
              On hover each row shows its button: here, Copy. */}
          <div className="flex flex-col gap-[2px]">
            {contact.phone ? (
              <ListItemButton
                as="row"
                href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
                mainText={contact.phone}
                icon={<DashboardIcon name="phone-solid" size={14} />}
                trailingButton={
                  <CopyButton value={contact.phone} what="phone number" onNotify={onNotify} />
                }
              />
            ) : null}
            {detail.email ? (
              <ListItemButton
                as={onCompose ? 'row' : 'static'}
                onClick={onCompose}
                mainText={detail.email}
                icon={<DashboardIcon name="envelope-solid" size={14} />}
                trailingButton={
                  <CopyButton value={detail.email} what="email address" onNotify={onNotify} />
                }
              />
            ) : null}
            {websites.map((link) => (
              <ListItemButton
                key={link.url}
                as="row"
                href={toUrl(link.url)}
                target="_blank"
                mainText={link.url}
                icon={<DashboardIcon name={LINK_META[link.kind].icon} size={14} />}
                trailingButton={
                  <CopyButton value={toUrl(link.url)} what="link" onNotify={onNotify} />
                }
              />
            ))}
            {profiles.length > 0 ? (
              <div className="flex items-center gap-[2px]">
                {profiles.map((link) => (
                  <IconButton
                    key={link.url}
                    href={toUrl(link.url)}
                    target="_blank"
                    variant="light-w-hover"
                    size="md"
                    aria-label={LINK_META[link.kind].label}
                    icon={<DashboardIcon name={LINK_META[link.kind].icon} size={14} />}
                  />
                ))}
              </div>
            ) : null}
          </div>
          {/* Drawn with no flow behind it yet. */}
          <TextButton
            size="md"
            wrapped
            underline="never"
            className="self-start"
            iconRight={<DashboardIcon name="plus-solid" size={11} />}
            iconRightSize={11}
          >
            Add more info
          </TextButton>
        </Block>
        {detail.country || contact.authorizedToWork ? (
          <>
            <BlockDivider />
            <Block title="Location">
              {detail.country ? (
                // Figma draws a List Item/Button; there's nothing to do with a
                // place yet, so it has no hover.
                <ListItemButton
                  as="static"
                  mainText={marketName(detail.country)}
                  icon={<DashboardIcon name="location-pin-solid" size={14} />}
                />
              ) : null}
              {contact.authorizedToWork ? (
                <div className="px-[5.5px]">
                  {/* UK spelling. Not in Figma, which has "Authorized" (22 Dec). */}
                  <Status status="success">Authorised to work</Status>
                </div>
              ) : null}
            </Block>
          </>
        ) : null}
        <BlockDivider />
        {/* Figma 10670:729759: 18px in, 10px above and below, the 20px
            avatar stack 12px under the title. */}
        <section className="flex flex-col gap-[12px] px-[18px] py-[10px]">
          <h3 className="text-caption-m text-trim-cap text-text-secondary">Assigned</h3>
          <AssignedPeople
            appId={detail.id}
            candidateName={detail.name}
            canAssign={canAssign}
            onToast={onToast}
            people={(people.data ?? []).flatMap((person) =>
              person.id
                ? [
                    {
                      id: person.id,
                      name: person.name,
                      colour: person.colour,
                      avatarUrl: person.avatarUrl,
                    },
                  ]
                : [],
            )}
          />
        </section>
      </aside>
      {editing ? (
        <ScheduledEmailDialog
          jobId={jobId}
          appId={detail.id}
          candidateName={detail.name}
          message={editing}
          rejection={
            detail.status === 'rejected' &&
            waitingRejection([editing], detail.decidedAt) !== undefined
          }
          reason={disqualifyReason}
          withCcAndBcc={Boolean(mailbox.data?.canEmail)}
          onSaved={(saved) => emailEdited(editing, saved)}
          onClose={() => setEditing(null)}
          onToast={onToast}
        />
      ) : null}
    </div>
  )
}

export { CandidateOverview, CandidateOverviewLoading }
export type { CandidateOverviewProps }
