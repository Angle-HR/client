/**
 * Events with a candidate (Figma: Communications/Events, 12289:338106): the
 * calls, interviews and internal meetings, the links a candidate books a time
 * with, and the hours those links offer.
 *
 * The API schedules interviews today, with a kind, a place and interviewers.
 * Not in the API yet, so only the local mock (scripts/mock-api) keeps them: an
 * event's title and type, its call provider, guests by email and everyone's
 * replies; reminders and bringing a cancelled event back; booking links; and
 * availability. Where they are missing (staging) an event still schedules, its
 * title is worked out here, and booking links aren't offered.
 */

import type { Interview, InterviewBody } from './communications'

type EventType = 'phone' | 'interview' | 'internal'
type MeetingProvider = 'google_meet' | 'microsoft_teams' | 'custom'
type AttendeeRole = 'organizer' | 'candidate' | 'member' | 'guest'
type AttendeeReply = 'accepted' | 'awaiting'

interface ApiEventAttendee {
  user_id?: string
  email?: string
  name?: string
  role?: string
  reply?: string
}

interface EventAttendeeData {
  /** A teammate's id; empty for the candidate and guests. */
  userId: string
  email: string
  name: string
  role: AttendeeRole
  /** Empty where the API doesn't know. */
  reply: AttendeeReply | ''
}

/** Figma's three options at the top of the form (12289:172821). */
const EVENT_TYPES: ReadonlyArray<{ key: EventType; label: string }> = [
  { key: 'phone', label: 'Phone call' },
  { key: 'interview', label: 'Interview' },
  { key: 'internal', label: 'Internal meeting' },
]

const PROVIDERS: ReadonlyArray<{ key: MeetingProvider; label: string }> = [
  { key: 'microsoft_teams', label: 'Microsoft Teams' },
  { key: 'google_meet', label: 'Google Meet' },
  { key: 'custom', label: 'Custom link' },
]

function providerLabel(provider: MeetingProvider): string {
  return PROVIDERS.find((item) => item.key === provider)?.label ?? 'Google Meet'
}

function toProvider(value: string | undefined): MeetingProvider {
  return PROVIDERS.find((item) => item.key === value)?.key ?? 'google_meet'
}

function toAttendee(row: ApiEventAttendee): EventAttendeeData {
  const role = (['organizer', 'candidate', 'member', 'guest'] as const).find(
    (item) => item === row.role,
  )
  return {
    userId: row.user_id ?? '',
    email: row.email ?? '',
    name: row.name ?? '',
    role: role ?? 'guest',
    reply: row.reply === 'accepted' || row.reply === 'awaiting' ? row.reply : '',
  }
}

/** Figma's titles: "Recruiter call with Sofia Martinez", "Debrief: Sofia Martinez". */
function defaultTitle(type: EventType, candidateName: string): string {
  if (type === 'internal') return `Debrief: ${candidateName}`
  return type === 'phone'
    ? `Recruiter call with ${candidateName}`
    : `Interview with ${candidateName}`
}

type EventGroup = 'upcoming' | 'past' | 'cancelled'

/** Which of the list's sections an event is in. A finished one is past even when nobody closed it. */
function eventGroup(
  event: Pick<Interview, 'status' | 'endsAt' | 'startsAt'>,
  now: Date,
): EventGroup {
  if (event.status === 'cancelled') return 'cancelled'
  if (event.status === 'completed') return 'past'
  return Date.parse(event.endsAt || event.startsAt) < now.getTime() ? 'past' : 'upcoming'
}

/** Upcoming soonest first; the other two latest first. */
function groupEvents(events: ReadonlyArray<Interview>, now: Date): Record<EventGroup, Interview[]> {
  const groups: Record<EventGroup, Interview[]> = { upcoming: [], past: [], cancelled: [] }
  for (const event of events) groups[eventGroup(event, now)].push(event)
  const at = (event: Interview) => Date.parse(event.startsAt) || 0
  groups.upcoming.sort((a, b) => at(a) - at(b))
  groups.past.sort((a, b) => at(b) - at(a))
  groups.cancelled.sort((a, b) => at(b) - at(a))
  return groups
}

/**
 * An event's status: cancelled, or the candidate's reply (everyone's, for a
 * meeting they aren't in). Undefined where the API doesn't know the replies.
 */
function eventStatus(
  event: Pick<Interview, 'status' | 'attendees'>,
): 'accepted' | 'awaiting' | 'cancelled' | undefined {
  if (event.status === 'cancelled') return 'cancelled'
  const candidate = event.attendees.filter((person) => person.role === 'candidate')
  const asked = candidate.length
    ? candidate
    : event.attendees.filter((person) => person.role !== 'organizer')
  const replies = asked.map((person) => person.reply)
  if (replies.length === 0 || replies.includes('')) return undefined
  return replies.every((reply) => reply === 'accepted') ? 'accepted' : 'awaiting'
}

/**
 * What puts an event back as it was, for Undo after an edit. Its call provider
 * and guests only where the server takes them (`full`): others refuse them.
 */
function eventBody(event: Interview, full: boolean): InterviewBody {
  return {
    title: event.title,
    type: event.type,
    starts_at: event.startsAt,
    timezone: event.timezone,
    duration_minutes: event.durationMinutes,
    kind: event.kind,
    location: event.location,
    notes: event.notes,
    interviewer_ids: event.interviewerIds,
    ...(full
      ? {
          provider: event.provider,
          guest_emails: event.attendees
            .filter((person) => person.role === 'guest')
            .map((person) => person.email),
        }
      : {}),
  }
}

/* Booking links ------------------------------------------------------------ */

/** Figma's address (12289:174768). The page candidates book on isn't built yet. */
const BOOKING_HOST = 'book.tryopenhr.com'

interface ApiBookingLink {
  id?: string
  title?: string
  description?: string
  /** What follows the host, e.g. "ol/2323". */
  slug?: string
  provider?: string
  duration_minutes?: number
  buffer_minutes?: number
}

interface BookingLink {
  id: string
  title: string
  description: string
  slug: string
  provider: MeetingProvider
  durationMinutes: number
  bufferMinutes: number
}

type BookingLinkBody = Required<Omit<ApiBookingLink, 'id'>>

interface ApiSentLink {
  id?: string
  link?: ApiBookingLink
  sent_at?: string
  status?: string
}

/** A booking link sent to one candidate: Pending until they book, or it's cancelled. */
interface SentLink {
  id: string
  link: BookingLink
  sentAt: string
  status: 'sent' | 'booked' | 'cancelled'
}

function toBookingLink(row: ApiBookingLink | undefined): BookingLink {
  return {
    id: row?.id ?? '',
    title: row?.title ?? '',
    description: row?.description ?? '',
    slug: row?.slug ?? '',
    provider: toProvider(row?.provider),
    durationMinutes: row?.duration_minutes ?? 30,
    bufferMinutes: row?.buffer_minutes ?? 0,
  }
}

function toSentLink(row: ApiSentLink): SentLink {
  return {
    id: row.id ?? '',
    link: toBookingLink(row.link),
    sentAt: row.sent_at ?? '',
    status: row.status === 'booked' || row.status === 'cancelled' ? row.status : 'sent',
  }
}

function bookingLinkBody(link: BookingLink): BookingLinkBody {
  return {
    title: link.title,
    description: link.description,
    slug: link.slug,
    provider: link.provider,
    duration_minutes: link.durationMinutes,
    buffer_minutes: link.bufferMinutes,
  }
}

function bookingAddress(link: Pick<BookingLink, 'slug'>): string {
  return `${BOOKING_HOST}/${link.slug}`
}

function bookingUrl(link: Pick<BookingLink, 'slug'>): string {
  return `https://${bookingAddress(link)}`
}

/** What can follow the host: letters, numbers, dashes and slashes between them. */
function isBookingSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:[-/][a-z0-9]+)*$/i.test(slug)
}

/** Whether one of these endings is the same address: capitals don't make another. */
function isTakenSlug(slug: string, taken: readonly string[]): boolean {
  return taken.some((item) => item.toLowerCase() === slug.toLowerCase())
}

/** `slug`, or the first of `slug-2`, `slug-3`… that isn't taken. */
function freeSlug(slug: string, taken: readonly string[]): string {
  let free = slug
  for (let n = 2; isTakenSlug(free, taken); n += 1) free = `${slug}-${n}`
  return free
}

/** The path typed or pasted in the URL field, without the address in front of it. */
function cleanSlug(typed: string): string {
  return typed
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(new RegExp(`^${BOOKING_HOST.replaceAll('.', '\\.')}/?`, 'i'), '')
}

/* Availability ------------------------------------------------------------- */

interface TimeRange {
  /** "09:00", on a 24-hour clock. */
  from: string
  to: string
}

interface AvailabilityDay {
  /** 1 for Monday to 7 for Sunday. */
  day: number
  /** Ticked: booking links offer this day. */
  enabled: boolean
  ranges: TimeRange[]
}

interface Availability {
  timezone: string
  days: AvailabilityDay[]
}

type ApiAvailability = Partial<Availability>

const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const

const WORKDAY: TimeRange = { from: '09:00', to: '17:00' }

/** Figma's first-time hours (12289:174507): Monday to Friday, 9 to 5. */
function defaultAvailability(timezone: string): Availability {
  return {
    timezone,
    days: DAY_NAMES.map((_, index) => ({
      day: index + 1,
      enabled: index < 5,
      ranges: index < 5 ? [{ ...WORKDAY }] : [],
    })),
  }
}

/** Null until the person has saved their hours once. */
function toAvailability(row: ApiAvailability | null | undefined): Availability | null {
  if (!row?.days?.length) return null
  const base = defaultAvailability(row.timezone || 'UTC')
  return {
    ...base,
    days: base.days.map((fallback) => {
      const saved = row.days?.find((item) => item.day === fallback.day)
      return saved
        ? { day: saved.day, enabled: Boolean(saved.enabled), ranges: saved.ranges ?? [] }
        : { ...fallback, enabled: false, ranges: [] }
    }),
  }
}

const minutesOf = (time: string): number => {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return hour * 60 + minute
}

const clock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** The slot "Add new time slot" adds: the hour after the last one, or a working day. */
function nextRange(ranges: ReadonlyArray<TimeRange>): TimeRange | null {
  if (ranges.length === 0) return { ...WORKDAY }
  const last = Math.max(...ranges.map((range) => minutesOf(range.to)))
  const from = last + 60
  const start = from + 60 < 24 * 60 ? from : last
  if (start + 60 >= 24 * 60) return null
  return { from: clock(start), to: clock(start + 60) }
}

/** What is wrong with a day's hours, or ''. */
function rangesProblem(ranges: ReadonlyArray<TimeRange>): string {
  if (ranges.some((range) => minutesOf(range.to) <= minutesOf(range.from)))
    return 'The end time must be after the start time'
  const sorted = [...ranges].sort((a, b) => minutesOf(a.from) - minutesOf(b.from))
  const overlap = sorted.some(
    (range, index) => index > 0 && minutesOf(range.from) < minutesOf(sorted[index - 1]!.to),
  )
  return overlap ? 'These times overlap' : ''
}

/** "Mon-Fri, 09:00-17:00" (Figma 12289:174768); days with other hours follow after a semicolon. */
function availabilitySummary(availability: Availability): string {
  const open = availability.days.filter((day) => day.enabled && day.ranges.length > 0)
  if (open.length === 0) return 'No hours set'
  const short = (day: number) => DAY_NAMES[day - 1]!.slice(0, 3)
  const groups: { from: number; to: number; hours: string }[] = []
  for (const day of open) {
    const hours = day.ranges.map((range) => `${range.from}-${range.to}`).join(', ')
    const last = groups[groups.length - 1]
    if (last && last.to === day.day - 1 && last.hours === hours) last.to = day.day
    else groups.push({ from: day.day, to: day.day, hours })
  }
  return groups
    .map(({ from, to, hours }) => `${short(from)}${to > from ? `-${short(to)}` : ''}, ${hours}`)
    .join('; ')
}

/* Time zones --------------------------------------------------------------- */

function zonePart(zone: string, name: 'long' | 'longOffset', at: Date): string {
  return (
    new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: name })
      .formatToParts(at)
      .find((part) => part.type === 'timeZoneName')?.value ?? ''
  )
}

/** "+01:00", "+00:00" for GMT. */
function zoneOffset(zone: string, at = new Date()): string {
  return /[+-]\d{2}:\d{2}/.exec(zonePart(zone, 'longOffset', at).replace('−', '-'))?.[0] ?? '+00:00'
}

/** The city of a zone: "London" for Europe/London. */
function zoneCity(zone: string): string {
  return (zone.split('/').pop() ?? zone).replaceAll('_', ' ')
}

/** The button's text, as Figma writes it: "London (GMT+01:00)". */
function zoneLabel(zone: string, at = new Date()): string {
  return `${zoneCity(zone)} (GMT${zoneOffset(zone, at)})`
}

/** A menu row, as Figma writes it: "Algiers (Central European Standard Time) [+01:00]". */
function zoneRow(zone: string, at = new Date()): string {
  return `${zoneCity(zone)} (${zonePart(zone, 'long', at)}) [${zoneOffset(zone, at)}]`
}

export {
  BOOKING_HOST,
  DAY_NAMES,
  EVENT_TYPES,
  PROVIDERS,
  availabilitySummary,
  bookingAddress,
  bookingLinkBody,
  bookingUrl,
  cleanSlug,
  defaultAvailability,
  defaultTitle,
  eventBody,
  eventGroup,
  eventStatus,
  groupEvents,
  freeSlug,
  isBookingSlug,
  isTakenSlug,
  nextRange,
  providerLabel,
  rangesProblem,
  toAttendee,
  toAvailability,
  toBookingLink,
  toProvider,
  toSentLink,
  zoneCity,
  zoneLabel,
  zoneRow,
}
export type {
  ApiAvailability,
  ApiBookingLink,
  ApiEventAttendee,
  ApiSentLink,
  AttendeeReply,
  AttendeeRole,
  Availability,
  AvailabilityDay,
  BookingLink,
  BookingLinkBody,
  EventAttendeeData,
  EventGroup,
  EventType,
  MeetingProvider,
  SentLink,
  TimeRange,
}
