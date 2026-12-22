'use client'

import { useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'

import { Avatar } from '../avatar/avatar'
import { UserChip } from '../avatar/user-chip'
import { TextButton } from '../button/text-button'
import { MaskIcon } from '../icons/mask-icon'
import { Divider } from '../notification/divider'
import { Status } from '../status'

import { EventMenu } from './event-menu'
import { EVENT_MOTION, EVENT_REPLY, EVENT_STATUS } from './event-row.figma'
import { formatEventTime } from './event-time'

type EventStatus = keyof typeof EVENT_STATUS
type EventReply = keyof typeof EVENT_REPLY

interface EventAttendee {
  id: string
  name: string
  /** Shown in brackets after the name, e.g. "Candidate". */
  role?: string
  /** A 24px avatar, e.g. `<Avatar size={24} text="S" />`. */
  avatar: ReactNode
  /** Adds the small badge on the avatar. */
  reply?: EventReply
}

interface EventRowProps {
  title: string
  startsAt: Date | string
  endsAt: Date | string
  /** Left out when nobody knows the replies: the line then ends with the length. */
  status?: EventStatus
  /** Where the date and time are read, e.g. "Europe/London". The browser's zone by default. */
  timeZone?: string
  /** What "Today" and "Tomorrow" are measured from. The current time by default. */
  now?: Date
  /** The video call. Adds Join meeting, which moves into the details when they open. */
  meetingUrl?: string
  /** The number for a phone call, instead of a meeting link. Shown with a copy button. */
  phone?: string
  /** The address, for a meeting in person. Shows the meeting link when left out. */
  location?: string
  attendees?: EventAttendee[]
  description?: string
  /** Shows or hides the details from outside. Leave out to let the row handle it. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Each button and menu row only shows when its handler is set. */
  onEdit?: () => void
  onCopyLink?: () => void
  onSendReminder?: () => void
  onCancelEvent?: () => void
  /** Copies `phone`. */
  onCopyPhone?: () => void
  /** For a cancelled event: starts a new one from it. */
  onScheduleAgain?: () => void
  className?: string
}

// All values from event-row.figma.ts. Class strings are spelled out so Tailwind sees them.
// The arrow everywhere on the card; only its buttons and links show the hand.
const ROW =
  'relative isolate cursor-default flex w-full flex-col rounded-lg-12 p-[8px] transition-colors duration-100 ease-figma-out'
const ACTIVE = 'bg-bg-transparent-lighter'
const HOVER = 'hover:bg-bg-transparent-lighter hover:ease-figma-in'
// Not in Figma: the hover fill and a 1px blue ring while the title has keyboard focus.
const FOCUS =
  'has-[[data-event-toggle]:focus-visible]:bg-bg-transparent-lighter has-[[data-event-toggle]:focus-visible]:outline-solid has-[[data-event-toggle]:focus-visible]:outline-1 has-[[data-event-toggle]:focus-visible]:-outline-offset-1 has-[[data-event-toggle]:focus-visible]:outline-bg-selection-controls-selected'
const TITLE = 'block truncate-cap text-trim-cap text-body-l font-semibold'
const LINE = 'text-body-xs text-trim-cap whitespace-nowrap text-text-secondary'
const LABEL =
  'w-[120px] shrink-0 text-body-xs text-trim-cap text-text-tertiary @max-[560px]:w-[80px]'

// EVENT_MOTION. Each state carries its own timing, so clicking again halfway
// turns the animation round from where it is.
const HEIGHT = {
  open: 'grid-rows-[1fr] duration-150',
  closed: 'grid-rows-[0fr] duration-120',
}
const DETAIL =
  'transition-[opacity,translate] ease-out-strong motion-reduce:translate-y-0 motion-reduce:transition-opacity'
const DETAIL_STATE = {
  open: 'translate-y-0 opacity-100 duration-120',
  closed: '-translate-y-[4px] opacity-0 duration-80',
}
// Opening the row moves Join into the details, so the header's one fades out.
// It keeps its space, so nothing beside it shifts. On small rows it's the first
// button under the title, so there it closes up and Edit slides into its place.
const JOIN =
  'relative grid transition-[opacity,grid-template-columns,margin] ease-out-strong motion-reduce:transition-opacity'
const JOIN_STATE = {
  shown: 'grid-cols-[1fr] opacity-100 duration-120',
  hidden:
    'grid-cols-[1fr] opacity-0 duration-80 @max-[480px]:-mr-[6px] @max-[480px]:grid-cols-[0fr] @max-[480px]:duration-120',
}
// On small rows ⋮ leaves the other buttons for the top right, level with the title.
const MORE = '@max-[480px]:absolute @max-[480px]:top-0 @max-[480px]:right-0'

const icon = (name: string, size: number) => (
  <MaskIcon src={`/dashboard/icons/${name}.svg`} size={size} />
)

/** Only web links become links: a stored `javascript:` address must never run. */
const isWebLink = (url?: string): url is string => /^https?:\/\//i.test(url ?? '')

function Dot() {
  return (
    <span aria-hidden="true" className="text-caption-m text-trim-cap text-text-tertiary">
      ⋅
    </span>
  )
}

/** An attendee's avatar with their reply on it; the event form shows it too. */
function AttendeeAvatar({ avatar, reply }: Pick<EventAttendee, 'avatar' | 'reply'>) {
  if (!reply) return avatar
  const { label, colour, icon: glyph } = EVENT_REPLY[reply]
  return (
    <span className="relative inline-flex">
      {avatar}
      <span className="absolute -right-[2px] -bottom-[2px] inline-flex">
        <Avatar size={12} type="icon" colour={colour} icon={icon(glyph, 10)} />
        <span className="sr-only">{label}:</span>
      </span>
    </span>
  )
}

/**
 * A scheduled event or interview: its date, title, time and status, with its
 * details under it when you click the row. Figma: "Event states"
 * (12347:101925), values in event-row.figma.ts.
 */
function EventRow({
  title,
  startsAt,
  endsAt,
  status,
  timeZone,
  now,
  meetingUrl,
  location,
  attendees = [],
  description,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  onEdit,
  onCopyLink,
  onSendReminder,
  onCancelEvent,
  onCopyPhone,
  onScheduleAgain,
  phone,
  className = '',
}: EventRowProps): ReactNode {
  const detailsId = useId()
  const details = useRef<HTMLDivElement>(null)
  const [innerOpen, setInnerOpen] = useState(defaultOpen)
  const [menuMounted, setMenuMounted] = useState(false)

  const joinUrl = isWebLink(meetingUrl) ? meetingUrl : undefined
  const place = phone || location || meetingUrl?.replace(/^https?:\/\//i, '').replace(/\/$/, '')
  const hasDetails = Boolean(place || attendees.length || description)
  const open = hasDetails && (controlledOpen ?? innerOpen)

  const start = new Date(startsAt)
  const at = formatEventTime(start, new Date(endsAt), now ?? new Date(), timeZone)
  const state = status ? EVENT_STATUS[status] : null
  // Figma greys the title of a cancelled event (12289:178044).
  const titleColour = status === 'cancelled' ? 'text-text-secondary' : 'text-text-primary'

  const hasMenu = Boolean(onCopyLink || onSendReminder || onCancelEvent)
  const canCopyPhone = Boolean(phone && onCopyPhone)
  const hasLead = Boolean(joinUrl) || canCopyPhone
  const hasButtons = Boolean(hasLead || onEdit || onScheduleAgain)
  // Small rows: the title stops 6px short of ⋮.
  const titleWidth = hasMenu ? 'max-w-full @max-[480px]:max-w-[calc(100%-28px)]' : 'max-w-full'

  function toggle() {
    setInnerOpen(!open)
    onOpenChange?.(!open)
  }

  /** Clicking the open details closes them, right up to the row's edges. The title
   *  button does the same for keyboards and screen readers. */
  function onRowClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as Element
    const inDetails = target === event.currentTarget || details.current?.contains(target)
    if (!open || !inDetails || target.closest('a, button')) return
    // Dragging across the address to copy it ends in a click too.
    const selection = window.getSelection()
    if (selection?.toString() && details.current?.contains(selection.anchorNode)) return
    toggle()
  }

  /** The details rise into place one after another, and leave together. */
  const detail = (index: number) => ({
    className: `${DETAIL} ${open ? DETAIL_STATE.open : DETAIL_STATE.closed}`,
    style: { transitionDelay: open ? `${index * EVENT_MOTION.details.stagger}ms` : '0ms' },
  })

  // Figma: the number itself beside Edit, and a blue "Copy number" in the details.
  const copyPhone = (inDetails: boolean) => (
    <TextButton
      iconLeft={icon('document-duplicate-solid', inDetails ? 11 : 10)}
      aria-label={inDetails ? undefined : `Copy ${phone}`}
      onClick={onCopyPhone}
      {...(inDetails
        ? { size: 'md', accent: 'blue' }
        : { size: 'sm', wrapped: true, underline: 'never' })}
    >
      {inDetails ? 'Copy number' : phone}
    </TextButton>
  )

  const join = (inDetails: boolean) => (
    <TextButton
      href={joinUrl}
      target="_blank"
      rel="noopener noreferrer"
      iconLeft={icon('phone-arrow-up-right-solid', inDetails ? 11 : 10)}
      {...(inDetails
        ? { size: 'md', accent: 'blue' }
        : { size: 'sm', wrapped: true, underline: 'never' })}
    >
      Join meeting
      <span className="sr-only"> (opens in new tab)</span>
    </TextButton>
  )

  return (
    <div
      data-state={open ? 'open' : 'closed'}
      onClick={onRowClick}
      className={`@container ${ROW} ${open || menuMounted ? ACTIVE : HOVER} ${FOCUS} ${menuMounted ? 'z-10' : ''} ${className}`}
    >
      {/* Above the details: their fade and slide give them a layer of their own,
          which would otherwise cover the open menu. */}
      <div className="relative z-10 flex w-full items-center justify-between @max-[560px]:flex-col @max-[560px]:items-start @max-[560px]:gap-[12px]">
        <div className="flex w-full min-w-0 flex-1 items-center gap-[7px] @max-[480px]:items-start">
          <time
            dateTime={start.toISOString()}
            className="flex size-[44px] shrink-0 flex-col items-center justify-center gap-[7px] rounded-sm-7 bg-bg-secondary font-semibold whitespace-nowrap shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium)]"
          >
            <span className="text-caption-s text-trim-cap text-text-tertiary uppercase">
              {at.month}
            </span>
            <span className="text-body-xl text-trim-cap text-text-primary">{at.day}</span>
          </time>
          {/* Small rows: 6px above and below puts one line where centring would, and
              keeps the title level with ⋮ when the line wraps. */}
          <div className="flex min-w-0 flex-1 flex-col items-start gap-[10px] @max-[480px]:py-[6px]">
            {hasDetails ? (
              <button
                type="button"
                data-event-toggle=""
                aria-expanded={open}
                aria-controls={detailsId}
                onClick={toggle}
                title={title}
                // The button covers the whole header, so a click anywhere on it
                // opens the row. The buttons on the right sit above it.
                className={`${titleWidth} cursor-default text-left outline-none after:absolute after:-inset-[8px] after:rounded-lg-12`}
              >
                <span className={`${TITLE} ${titleColour} max-w-full`}>{title}</span>
              </button>
            ) : (
              <span title={title} className={`${TITLE} ${titleColour} ${titleWidth}`}>
                {title}
              </span>
            )}
            <div className="flex flex-wrap items-center gap-x-[4px] gap-y-[6px]">
              <span className={LINE}>{at.when}</span>
              <Dot />
              <span className={LINE}>{at.time}</span>
              <span className={LINE}>({at.duration})</span>
              {state ? (
                <>
                  <Dot />
                  <Status size="small" status={state.status} icon={state.icon}>
                    {state.label}
                  </Status>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {hasButtons || hasMenu ? (
          <div
            className={`flex shrink-0 items-center gap-[6px] @max-[560px]:self-end ${hasButtons ? '@max-[480px]:self-start @max-[480px]:pl-[45px]' : '@max-[480px]:absolute @max-[480px]:top-0 @max-[480px]:right-0'}`}
          >
            {hasLead ? (
              <span
                inert={open}
                className={`${JOIN} ${open ? JOIN_STATE.hidden : JOIN_STATE.shown}`}
              >
                <span className="flex min-w-0 @max-[480px]:overflow-clip">
                  {joinUrl ? join(false) : copyPhone(false)}
                </span>
              </span>
            ) : null}
            <div className="flex items-center gap-[2px]">
              {onEdit ? (
                <TextButton
                  size="sm"
                  wrapped
                  underline="never"
                  iconLeft={icon('pencil-solid', 10)}
                  onClick={onEdit}
                  className="relative"
                >
                  Edit<span className="sr-only"> {title}</span>
                </TextButton>
              ) : null}
              {onScheduleAgain ? (
                <TextButton
                  size="sm"
                  wrapped
                  underline="never"
                  iconLeft={icon('calendar-solid', 10)}
                  onClick={onScheduleAgain}
                  className="relative"
                >
                  Schedule again<span className="sr-only">: {title}</span>
                </TextButton>
              ) : null}
              {hasMenu ? (
                <EventMenu
                  title={title}
                  className={MORE}
                  onCopyLink={onCopyLink}
                  onSendReminder={onSendReminder}
                  onCancel={onCancelEvent}
                  onMountedChange={setMenuMounted}
                />
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {hasDetails ? (
        <div
          ref={details}
          id={detailsId}
          inert={!open}
          className={`grid w-full transition-[grid-template-rows] ease-figma-out motion-reduce:transition-none ${open ? HEIGHT.open : HEIGHT.closed}`}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="flex flex-col gap-[8px] pt-[8px]">
              <div {...detail(0)}>
                <div className="px-[6px] py-[2px]">
                  <Divider padded />
                </div>
              </div>
              <dl className="flex flex-col gap-[4px] pt-[4px] pb-[12px] pl-[52px] @max-[560px]:pl-[6px]">
                {place ? (
                  <div {...detail(0)}>
                    <div className="flex items-start gap-[7px] py-[6px]">
                      <dt className={LABEL}>Location</dt>
                      <dd className="flex min-w-0 flex-wrap items-center gap-x-[7px] gap-y-[8px]">
                        <span className="min-w-0 text-body-xs text-trim-cap-lines wrap-anywhere text-text-secondary">
                          {place}
                        </span>
                        {joinUrl ? join(true) : canCopyPhone ? copyPhone(true) : null}
                      </dd>
                    </div>
                  </div>
                ) : null}
                {attendees.length ? (
                  <div {...detail(1)}>
                    <div className="flex items-start gap-[7px] py-[10px]">
                      <dt className={LABEL}>Attendees</dt>
                      <dd className="min-w-0 flex-1">
                        <ul role="list" className="flex flex-col gap-[8px]">
                          {attendees.map(({ id, name, role, avatar, reply }) => (
                            <li key={id} className="flex">
                              <UserChip
                                order="horizontal"
                                name={name}
                                subText={role ? `(${role})` : undefined}
                                avatar={<AttendeeAvatar avatar={avatar} reply={reply} />}
                              />
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  </div>
                ) : null}
                {description ? (
                  <div {...detail(2)}>
                    <div className="flex items-start gap-[7px] py-[5px]">
                      <dt className={LABEL}>Description</dt>
                      <dd className="min-w-0 flex-1 text-body-xs leading-19_2 text-trim-cap-lines wrap-anywhere whitespace-pre-line text-text-secondary">
                        {description}
                      </dd>
                    </div>
                  </div>
                ) : null}
              </dl>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export { AttendeeAvatar, EventRow }
export type { EventAttendee, EventReply, EventRowProps, EventStatus }
