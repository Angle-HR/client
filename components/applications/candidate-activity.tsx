'use client'

import { Fragment, useEffect, useId, useMemo, useState, type ReactElement } from 'react'

import { StageAvatar } from '@/components/applications/stage-chip'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Avatar, Button, Divider, TextButton, getInitials } from '@/components/ui'
import { SegmentedControl } from '@/components/ui/segmented-control'
import {
  LOG_FILTERS,
  activityLines,
  filterLines,
  groupLines,
  type LogFilter,
  type LogGroup,
  type LogLine,
  type LogTarget,
} from '@/lib/applications/activity-log'
import { noteTime } from '@/lib/applications/note-text'
import { formatDateTime } from '@/lib/dates'
import { colourFor } from '@/lib/jobs/api'
import {
  useApplicationActivity,
  useApplicationEmails,
  useApplicationInterviews,
  useApplicationNotes,
  useApplicationOffers,
  usePeople,
} from '@/lib/queries'

import type { ApplicantDetail } from '@/lib/applications/api'
import type { DisqualifyReason, PipelineStage } from '@/lib/applications/pipeline'
import type { JobManager } from '@/lib/jobs/types'

interface CandidateActivityProps {
  jobId: string
  appId: string
  candidateName: string
  jobTitle: string
  application: ApplicantDetail | undefined
  stages: ReadonlyArray<PipelineStage>
  reasons: ReadonlyArray<DisqualifyReason>
  /** Goes to what a line is about. */
  onOpen: (target: LogTarget) => void
  /** Moves a disqualified candidate back to a stage; omitted for someone who can't. */
  onRestore?: (stage: PipelineStage) => void
}

type Person = Pick<JobManager, 'name' | 'colour' | 'avatarUrl'>

/** The connector between two icons: 9px of a 1px line. */
const LINE = 'w-px shrink-0 bg-border-transparent-light'

/** Folds away and back like the sidebar's groups: 200ms on the strong ease-out. */
function Fold({
  id,
  open,
  children,
}: {
  id: string
  open: boolean
  children: ReactElement
}): ReactElement {
  return (
    <div
      id={id}
      inert={!open}
      className={`grid transition-[grid-template-rows] duration-200 ease-out-strong motion-reduce:transition-none ${
        open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

/** One line of the log (Figma: Activity log item, 12803:59271). */
function LogItem({
  line,
  person,
  now,
  first,
  last,
  onOpen,
  onRestore,
}: {
  line: LogLine
  /** Who did it, with their name as the line says it. */
  person: Person | null
  now: Date
  /** The very first line has nothing above it to join. */
  first: boolean
  last: boolean
  onOpen: (target: LogTarget) => void
  onRestore?: (stage: PipelineStage) => void
}): ReactElement {
  const [open, setOpen] = useState(false)
  const detailsId = useId()
  const { details, link, restoreTo } = line
  const expands = Boolean(details?.length || link)

  const body = (
    <>
      {person ? (
        <span className="inline-flex shrink-0">
          <Avatar
            size={18}
            circular
            type={person.avatarUrl ? 'image-border' : 'initials'}
            src={person.avatarUrl}
            text={getInitials(person.name, 1)}
            colour={person.colour}
          />
        </span>
      ) : null}
      {/* Not in Figma: a line too long for the panel wraps. */}
      <span className="min-w-0 text-left text-body-s leading-19_5 text-trim-cap-lines wrap-anywhere text-text-secondary">
        {person ? (
          <>
            <span className="font-medium text-text-primary">{person.name}</span>{' '}
          </>
        ) : null}
        {line.words.map((word, index) => (
          <Fragment key={index}>
            {index > 0 ? ' ' : null}
            <span className={word.strong ? 'font-medium text-text-primary' : undefined}>
              {word.text}
            </span>
          </Fragment>
        ))}
        {/* Tied to the words, so a wrapped line never starts with the dot. */}
        <span className="text-body-xs text-text-tertiary">{'\u00a0⋅ '}</span>
        <time
          dateTime={line.at}
          title={formatDateTime(line.at)}
          className="text-body-xs whitespace-nowrap text-text-tertiary"
        >
          {noteTime(line.at, now)}
        </time>
      </span>
    </>
  )
  const row = 'flex min-h-[32px] w-full items-center gap-[6px] rounded-sm-8 px-[8px] py-[7px]'

  return (
    <li className="group/log flex gap-[4px]">
      <span aria-hidden="true" className="flex w-[32px] shrink-0 flex-col items-center">
        {first ? null : <span className={`h-[9px] ${LINE}`} />}
        {/* Figma's hover changes this circle's fill with the row's. */}
        <span
          className={`flex size-[32px] shrink-0 items-center justify-center rounded-full bg-bg-primary ${
            expands ? 'group-has-[[data-log-row]:hover]/log:bg-bg-transparent-light' : ''
          }`}
        >
          {'stage' in line.icon ? (
            <StageAvatar kind={line.icon.stage} />
          ) : (
            <span
              className={`inline-flex ${line.icon.failed ? 'text-text-error' : 'text-text-secondary'}`}
            >
              <DashboardIcon name={line.icon.name} size={13} />
            </span>
          )}
        </span>
        {last ? null : <span className={`min-h-[9px] flex-1 ${LINE}`} />}
      </span>
      <div className={`flex min-w-0 flex-1 flex-col ${first ? '' : 'pt-[9px]'}`}>
        {expands ? (
          <button
            type="button"
            data-log-row=""
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen(!open)}
            // Not in Figma: the keyboard's focus has the hover fill.
            className={`${row} cursor-pointer transition-colors duration-50 ease-figma-out hover:bg-bg-transparent-light hover:ease-figma-in focus-visible:bg-bg-transparent-light focus-visible:outline-none`}
          >
            {body}
          </button>
        ) : (
          <div className={row}>{body}</div>
        )}
        {expands ? (
          // Figma lists what a line shows when it opens, but not how it looks.
          <Fold id={detailsId} open={open}>
            <div className="flex flex-col items-start gap-[8px] px-[8px] pt-[4px] pb-[10px]">
              {details?.length ? (
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-[16px] gap-y-[6px] text-body-xs leading-19_2">
                  {details.map(({ label, value, long }) => (
                    <div key={label} className="contents">
                      <dt className="text-text-tertiary">{label}</dt>
                      <dd
                        className={`wrap-anywhere whitespace-pre-wrap text-text-primary ${long ? 'line-clamp-3' : ''}`}
                      >
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {link || (restoreTo && onRestore) ? (
                <div className="-ml-[6px] flex items-center gap-[4px]">
                  {link ? (
                    <TextButton
                      size="sm"
                      wrapped
                      underline="never"
                      onClick={() => onOpen(link.target)}
                    >
                      {link.label}
                    </TextButton>
                  ) : null}
                  {restoreTo && onRestore ? (
                    <TextButton
                      size="sm"
                      wrapped
                      underline="never"
                      onClick={() => onRestore(restoreTo)}
                    >
                      Restore to {restoreTo.name}
                    </TextButton>
                  ) : null}
                </div>
              ) : null}
            </div>
          </Fold>
        ) : null}
        {last ? null : <span aria-hidden="true" className="h-[9px] shrink-0" />}
      </div>
    </li>
  )
}

/** A week or a day, under Figma's Timeline divider (12870:242949) unless it's this week. */
function LogSection({
  group,
  open,
  onToggle,
  children,
}: {
  group: LogGroup
  open: boolean
  onToggle: () => void
  children: ReactElement
}): ReactElement {
  const listId = useId()
  if (!group.label) return children
  return (
    <section aria-label={group.label} className="flex flex-col gap-[10px]">
      <div className="flex h-[22px] items-center gap-[12px] px-[16px]">
        <span className="min-w-0 flex-1">
          <Divider width="hairline" />
        </span>
        <TextButton
          size="sm"
          wrapped
          underline="never"
          // The open group isn't a menu, so its label keeps the resting look.
          className="aria-expanded:not-hover:bg-transparent"
          aria-expanded={open}
          aria-controls={listId}
          iconRight={
            <DashboardIcon name={open ? 'chev-down-solid' : 'chev-right-solid'} size={10} />
          }
          onClick={onToggle}
        >
          {group.label}
        </TextButton>
        <span className="min-w-0 flex-1">
          <Divider width="hairline" />
        </span>
      </div>
      <Fold id={listId} open={open}>
        {children}
      </Fold>
    </section>
  )
}

/**
 * Everything that happened with a candidate, newest first (Figma 12876:299742,
 * the second screen: the one built from its own components).
 */
function CandidateActivity({
  jobId,
  appId,
  candidateName,
  jobTitle,
  application,
  stages,
  reasons,
  onOpen,
  onRestore,
}: CandidateActivityProps): ReactElement {
  const activity = useApplicationActivity(jobId, appId)
  const messages = useApplicationEmails(jobId, appId)
  const interviews = useApplicationInterviews(jobId, appId)
  const offers = useApplicationOffers(jobId, appId)
  const notes = useApplicationNotes(jobId, appId)
  const people = usePeople()
  const [filter, setFilter] = useState<LogFilter>('all')
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(tick)
  }, [])

  const pages = activity.data?.pages
  const complete = !activity.hasNextPage
  const lines = useMemo(
    () =>
      activityLines({
        items: (pages ?? []).flatMap((page) => page.items),
        complete,
        candidateName,
        jobTitle,
        application,
        stages,
        reasons,
        messages: messages.data ?? [],
        interviews: interviews.data ?? [],
        offers: offers.data ?? [],
        notes: notes.data?.notes,
        people: people.data,
        now,
      }),
    [
      pages,
      complete,
      candidateName,
      jobTitle,
      application,
      stages,
      reasons,
      messages.data,
      interviews.data,
      offers.data,
      notes.data,
      people.data,
      now,
    ],
  )

  function personOf(actor: LogLine['actor']): Person | null {
    if (!actor) return null
    if (actor === 'candidate')
      return {
        name: candidateName.trim() || 'The candidate',
        colour: colourFor(candidateName || appId),
      }
    const found = people.data?.find((person) => person.id === actor.id)
    const name = found?.name || actor.name || 'A teammate'
    return {
      name,
      colour: found?.colour ?? colourFor(actor.id || name),
      avatarUrl: found?.avatarUrl,
    }
  }

  if (activity.isError) {
    return (
      <p role="alert" className="px-[12px] text-body-s text-text-secondary">
        We couldn&apos;t load the activity.
      </p>
    )
  }
  // The emails, events and offers name what the lines are about, so all wait together.
  if (!activity.data || messages.isPending || interviews.isPending || offers.isPending)
    return <p className="px-[12px] text-body-s text-text-secondary">Loading…</p>

  const groups = groupLines(filterLines(lines, filter), now)

  return (
    // 16px from the right of the panel's body, as Figma has it. On the left the
    // filter and the rows' circles start on the avatar's line (the user's call,
    // 29 Dec), not Figma's 10px.
    <div className="flex flex-col gap-[28px] pr-[10px] pb-[40px] pl-[12px]">
      <SegmentedControl
        aria-label="Show"
        className="w-fit max-w-full"
        options={LOG_FILTERS}
        value={filter}
        onValueChange={setFilter}
      />
      <div className="flex flex-col gap-[10px]">
        {groups.length === 0 ? (
          <p role="status" className="px-[12px] text-body-s text-text-secondary">
            {complete ? 'Nothing has happened yet.' : 'Nothing here in the latest activity.'}
          </p>
        ) : null}
        {groups.map((group, groupIndex) => {
          const open = toggled[group.key] ?? group.startsOpen
          return (
            <LogSection
              key={group.key}
              group={group}
              open={open}
              onToggle={() => setToggled((all) => ({ ...all, [group.key]: !open }))}
            >
              <ol aria-label={group.label || 'This week'} className="flex flex-col py-[10px]">
                {group.lines.map((line, index) => (
                  <LogItem
                    key={line.key}
                    line={line}
                    person={personOf(line.actor)}
                    now={now}
                    first={groupIndex === 0 && index === 0}
                    last={index === group.lines.length - 1}
                    onOpen={onOpen}
                    onRestore={onRestore}
                  />
                ))}
              </ol>
            </LogSection>
          )
        })}
        {activity.hasNextPage ? (
          // Not in Figma: the server sends the log a page at a time.
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-fit self-center"
            loading={activity.isFetchingNextPage}
            onClick={() => void activity.fetchNextPage()}
          >
            Load more
          </Button>
        ) : null}
      </div>
    </div>
  )
}

export { CandidateActivity }
export type { CandidateActivityProps }
