'use client'

import { useLayoutEffect, useRef, useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import {
  BannerSmall,
  Button,
  Checkbox,
  DateInput,
  Divider,
  IconButton,
  LabelWrapper,
  ListItemLocation,
  RadioButton,
  TextInput,
  Textarea,
  TimeInput,
} from '@/components/ui'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { EVENT_TYPES, defaultTitle } from '@/lib/applications/events'
import { browserZone, isoToZoned, localInput, zonedToIso } from '@/lib/applications/time'
import { apiMessage, colourFor } from '@/lib/jobs/api'
import { useInterviewActions } from '@/lib/mutations'
import { useEmailSettings, useHiringMe, usePeople } from '@/lib/queries'
import { useCompanyAddress } from '@/lib/use-company-address'

import { AttendeesField } from './attendees'
import { ProviderPicker, ZonePicker } from './pickers'
import {
  addMinutes,
  clockOf,
  datePartsOf,
  isoDateOf,
  minutesBetween,
  timePartsOf,
} from './time-parts'

import type { Interview, InterviewBody } from '@/lib/applications/communications'
import type { EventType, MeetingProvider } from '@/lib/applications/events'

/** A new event, one being changed, or a cancelled one planned again. */
type EventFormMode = 'create' | 'edit' | 'again'

const WORDS: Record<EventFormMode, { title: string; submit: string }> = {
  create: { title: 'Create Event', submit: 'Send invite' },
  edit: { title: 'Edit Event', submit: 'Send Changes' },
  again: { title: 'Reschedule Event', submit: 'Resend invite' },
}

interface EventFormProps {
  jobId: string
  appId: string
  candidateName: string
  mode: EventFormMode
  /** What the form starts from when editing or planning again. */
  event?: Interview
  /**
   * The server keeps call providers, guests and titles (the mock does, staging
   * doesn't yet). Without it a call needs its own link and guests can't be asked.
   */
  full: boolean
  onSaved: (saved: Interview) => void
  onClose: () => void
}

/** The next half hour, at least 30 minutes away: a time that can still be kept. */
function soon(zone: string): string {
  const half = 30 * 60_000
  return isoToZoned(new Date(Math.ceil((Date.now() + half) / half) * half).toISOString(), zone)
}

function isWebAddress(text: string): boolean {
  try {
    return new URL(text).protocol === 'https:'
  } catch {
    return false
  }
}

/** Plans an event in the Events tab (Figma: 12289:172821, editing 12289:179188). */
function EventForm({
  jobId,
  appId,
  candidateName,
  mode,
  event,
  full,
  onSaved,
  onClose,
}: EventFormProps): ReactElement {
  const me = useHiringMe()
  const people = usePeople()
  const settings = useEmailSettings()
  const { schedule, update } = useInterviewActions(jobId, appId)
  const pending = schedule.isPending || update.isPending

  const [start] = useState(() => {
    const zone = event?.timezone || browserZone()
    // Planning again starts from a time still to come, not the old one.
    const local = event && mode === 'edit' ? isoToZoned(event.startsAt, zone) : soon(zone)
    const from = local.slice(11, 16)
    return {
      zone,
      date: local.slice(0, 10),
      from,
      to: addMinutes(from, event?.durationMinutes || 30),
    }
  })
  const [type, setType] = useState<EventType>(event?.type ?? 'phone')
  // Null until someone types one, so it follows the type.
  const [ownTitle, setOwnTitle] = useState<string | null>(event?.title ?? null)
  const [description, setDescription] = useState(event?.notes ?? '')
  const [date, setDate] = useState(() => datePartsOf(start.date))
  const [zone, setZone] = useState(start.zone)
  const [from, setFrom] = useState(() => timePartsOf(start.from))
  const [to, setTo] = useState(() => timePartsOf(start.to))
  const [place, setPlace] = useState<'online' | 'person'>(
    event?.kind === 'onsite' ? 'person' : 'online',
  )
  const [provider, setProvider] = useState<MeetingProvider>(
    full ? (event?.provider ?? 'google_meet') : 'custom',
  )
  const [link, setLink] = useState(
    event?.kind === 'video' && (event.provider === 'custom' || !full) ? event.location : '',
  )
  const [address, setAddress] = useState(event?.kind === 'onsite' ? event.location : '')
  const [atCompany, setAtCompany] = useState(false)
  const organizerId =
    (mode === 'edit'
      ? event?.attendees.find((person) => person.role === 'organizer')?.userId
      : undefined) ||
    me.data?.user_id ||
    ''
  const [members, setMembers] = useState<string[]>(event?.interviewerIds ?? [])
  const [guests, setGuests] = useState<string[]>(
    () =>
      event?.attendees.filter((person) => person.role === 'guest').map((person) => person.email) ??
      [],
  )
  const [poppedOut, setPoppedOut] = useState(false)
  const [minimised, setMinimised] = useState(false)
  // Popped out, the card is as tall as the room left under its top (less
  // 16px), and scrolls inside itself past that, so the panel behind stays put.
  const cardRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const card = cardRef.current
    if (!card) return
    if (!poppedOut || minimised) {
      card.style.maxHeight = ''
      return
    }
    const measure = () => {
      card.style.maxHeight = `${Math.max(240, window.innerHeight - card.getBoundingClientRect().top - 16)}px`
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [poppedOut, minimised])
  const [error, setError] = useState('')

  const title = ownTitle ?? defaultTitle(type, candidateName)
  const day = isoDateOf(date)
  const fromClock = clockOf(from)
  const toClock = clockOf(to)
  const startsAt = day && fromClock ? zonedToIso(`${day}T${fromClock}`, zone) : ''
  const minutes = minutesBetween(fromClock, toClock)
  const company = useCompanyAddress() ?? ''
  const typed = address.trim()
  // Not in Figma as such: there is no address lookup, so what is suggested is
  // the company's own address, once what is typed is part of it.
  const suggestion =
    !atCompany &&
    typed.length > 1 &&
    typed !== company &&
    company.toLowerCase().includes(typed.toLowerCase())
      ? company
      : ''

  const online = type !== 'phone' && place === 'online'
  const inPerson = type !== 'phone' && place === 'person'
  const where = inPerson
    ? atCompany
      ? company
      : typed
    : online && provider === 'custom'
      ? link.trim()
      : ''
  const linkProblem =
    online && provider === 'custom' && link.trim() !== '' && !isWebAddress(link.trim())
      ? 'Start the link with https://'
      : undefined
  const timeProblem =
    fromClock && toClock && minutes <= 0 ? 'The end time must be after the start time' : undefined
  const missingPlace = (inPerson || (online && provider === 'custom')) && !where
  const invitesCandidate = type !== 'internal'
  const noReplyTo = invitesCandidate && settings.data !== undefined && !settings.data.replyTo
  const blocked =
    !title.trim() ||
    !startsAt ||
    minutes <= 0 ||
    missingPlace ||
    Boolean(linkProblem) ||
    (noReplyTo && mode !== 'edit')

  const organizer = people.data?.find((person) => person.id === organizerId) ?? {
    id: organizerId,
    name: 'You',
    colour: colourFor(organizerId || 'you'),
  }
  const team = (people.data ?? []).filter((person) => person.id !== organizerId)

  function submit(): void {
    setError('')
    const body: InterviewBody = {
      title: title.trim(),
      type,
      starts_at: startsAt,
      timezone: zone,
      duration_minutes: minutes,
      kind: type === 'phone' ? 'phone' : inPerson ? 'onsite' : 'video',
      location: where,
      notes: description.trim(),
      interviewer_ids: members,
      invite: invitesCandidate,
      // Servers that can't make call links or ask guests refuse these.
      ...(full ? { provider, guest_emails: guests } : {}),
    }
    const done = {
      onSuccess: onSaved,
      onError: (cause: unknown) =>
        setError(apiMessage(cause, 'That did not go through. Try again.')),
    }
    if (mode === 'edit' && event) update.mutate({ id: event.id, body }, done)
    else schedule.mutate(body, done)
  }

  const header = (
    <div className="flex h-[24px] items-center justify-between">
      <h3 className="text-body-s font-medium text-trim-cap text-text-primary">
        {WORDS[mode].title}
      </h3>
      <div className="flex items-center gap-[2px]">
        {minimised ? (
          <>
            <IconButton
              variant="tertiary"
              size="sm"
              aria-label="Open event"
              tooltip="Open"
              onClick={() => setMinimised(false)}
              icon={<DashboardIcon name="zoom-outline" size={14} />}
            />
            <IconButton
              variant="tertiary"
              size="sm"
              aria-label="Close event"
              tooltip="Close"
              onClick={onClose}
              icon={<DashboardIcon name="x-mark-solid" size={14} />}
            />
          </>
        ) : (
          <>
            <IconButton
              variant="tertiary"
              size="sm"
              aria-label={poppedOut ? 'Put back in the tab' : 'Pop out'}
              tooltip={poppedOut ? 'Put back' : 'Pop out'}
              onClick={() => setPoppedOut(!poppedOut)}
              icon={
                <DashboardIcon name={poppedOut ? 'zoom-outline' : 'pop-out-outline'} size={14} />
              }
            />
            <IconButton
              variant="tertiary"
              size="sm"
              aria-label="Minimise"
              tooltip="Minimise"
              onClick={() => setMinimised(true)}
              icon={<DashboardIcon name="dash-solid" size={14} />}
            />
          </>
        )}
      </div>
    </div>
  )

  return (
    <section
      ref={cardRef}
      aria-label={WORDS[mode].title}
      // The border is drawn over the footer, whose fade would cover it.
      className={`flex flex-col rounded-lg-12 bg-bg-light shadow-slots-small after:pointer-events-none after:absolute after:inset-0 after:z-[2] after:rounded-[inherit] after:outline-[0.5px] after:-outline-offset-[0.5px] after:outline-border-transparent-medium ${
        poppedOut && !minimised
          ? // Popped out it scrolls inside itself, so the panel behind stays
            // put and Cancel and Send sit at the card's own foot (30 Dec).
            'absolute top-[21px] right-0 z-10 w-[544px] max-w-full'
          : 'relative w-full'
      }`}
    >
      <div
        className={`flex flex-col gap-[2px] pt-[10px] pr-[14px] pl-[16px] ${minimised ? 'pb-[10px]' : ''}`}
      >
        {header}
        {/* Kept while minimised, so opening it again brings everything back. */}
        <div hidden={minimised}>
          <div className="flex h-[38px] items-center">
            <SegmentedControl
              aria-label="Event type"
              className="w-fit"
              options={EVENT_TYPES}
              value={type}
              onValueChange={setType}
            />
          </div>
          <Divider padded />
        </div>
      </div>

      <div
        hidden={minimised}
        className={poppedOut ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain' : undefined}
      >
        <div className="flex flex-col gap-[10px] px-[16px] pb-[20px]">
          {/* Figma fills the panel's width; the user asked for a limit (27 Dec).
              619px is what its event dialog gives them (12289:174771). */}
          <div className="flex max-w-[619px] flex-col gap-[12px] py-[14px]">
            <TextInput
              label="Title"
              showHelper={false}
              value={title}
              onChange={(change) => setOwnTitle(change.target.value)}
            />
            <Textarea
              label="Description"
              showHelper={false}
              // Figma's placeholder is the component's own, "Enter some Placeholder".
              placeholder="What is this event about?"
              // As in a dialog, so a long text scrolls and the rest stays near.
              maxHeight={200}
              value={description}
              onChange={(change) => setDescription(change.target.value)}
            />
          </div>

          <div className="flex flex-col gap-[20px] py-[12px]">
            <div className="flex flex-wrap items-end gap-[12px]">
              <div className="w-[143px]">
                <DateInput
                  label="Date"
                  value={date}
                  onChange={setDate}
                  min={localInput(new Date()).slice(0, 10)}
                />
              </div>
              <span className="flex h-[32px] items-center">
                <ZonePicker
                  zone={zone}
                  at={startsAt ? new Date(startsAt) : undefined}
                  onChange={setZone}
                />
              </span>
            </div>
            <div className="flex flex-wrap items-start gap-[16px]">
              <div className="w-[143px]">
                <TimeInput
                  label="From"
                  value={from}
                  onChange={(next) => {
                    // The end moves with the start, so the length stays.
                    const clock = clockOf(next)
                    if (clock && minutes > 0) setTo(timePartsOf(addMinutes(clock, minutes)))
                    setFrom(next)
                  }}
                />
              </div>
              <div className="w-[143px]">
                <TimeInput label="To" value={to} onChange={setTo} errorText={timeProblem} />
              </div>
            </div>
          </div>

          {type !== 'phone' ? (
            <fieldset className="flex flex-col items-start gap-[14px] py-[14px]">
              <legend className="float-left mb-[14px] w-full">
                <LabelWrapper label="Location" />
              </legend>
              <div className="flex items-center gap-[10px]">
                <RadioButton
                  name="event-place"
                  label="Online"
                  checked={place === 'online'}
                  onChange={() => setPlace('online')}
                />
                <RadioButton
                  name="event-place"
                  label="In person"
                  checked={place === 'person'}
                  onChange={() => setPlace('person')}
                />
              </div>
              {online ? (
                <div className="flex flex-col items-start gap-[10px]">
                  <ProviderPicker
                    provider={provider}
                    only={full ? undefined : ['custom']}
                    onChange={setProvider}
                  />
                  {provider === 'custom' ? (
                    <div className="flex items-start gap-[8px] pl-[8px]">
                      <span className="inline-flex h-[32px] items-center text-text-tertiary">
                        <DashboardIcon name="arrow-turn-down-right-outline" size={14} />
                      </span>
                      <TextInput
                        aria-label="Meeting link"
                        showLabel={false}
                        showHelper={Boolean(linkProblem)}
                        errorText={linkProblem}
                        className="w-[240px]"
                        type="url"
                        placeholder="https://"
                        showPrefixIcon
                        prefixIcon={<DashboardIcon name="link-solid" size={14} />}
                        value={link}
                        onChange={(change) => setLink(change.target.value)}
                      />
                    </div>
                  ) : (
                    <p className="pl-[3px] text-body-xs text-trim-cap text-text-tertiary">
                      A unique link is added when you send
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex w-[314px] max-w-full flex-col gap-[14px]">
                  <div className="relative">
                    <TextInput
                      label="Address"
                      placeholder="12, California"
                      helperText="Enter a full valid address"
                      value={atCompany ? company : address}
                      disabled={atCompany}
                      onChange={(change) => setAddress(change.target.value)}
                    />
                    {suggestion ? (
                      <div className="mt-[6px] rounded-lg-10 bg-bg-light p-[4px] shadow-slots-small outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium">
                        <ListItemLocation
                          address={suggestion}
                          onClick={() => setAddress(suggestion)}
                        />
                      </div>
                    ) : null}
                  </div>
                  {company ? (
                    <Checkbox
                      size={11}
                      label="Same as company address"
                      checked={atCompany}
                      onChange={(change) => setAtCompany(change.target.checked)}
                    />
                  ) : null}
                </div>
              )}
            </fieldset>
          ) : null}

          <AttendeesField
            organizer={organizer}
            candidateName={invitesCandidate ? candidateName : undefined}
            people={team}
            memberIds={members}
            guests={guests}
            canInvite={full}
            onMembers={setMembers}
            onGuests={setGuests}
          />
          {noReplyTo ? (
            <BannerSmall state="error">
              An invite needs a reply-to address. Set one in Settings → Hiring → Email first.
            </BannerSmall>
          ) : null}
          {error ? (
            <p role="alert" className="text-body-s text-text-error">
              {error}
            </p>
          ) : null}
        </div>

        {/* Figma: 72px, the form fading out under it as it scrolls. */}
        <div className="pointer-events-none sticky bottom-0 z-[1] flex h-[72px] items-center justify-end gap-[8px] rounded-b-lg-12 bg-linear-to-t from-bg-light from-60% to-transparent px-[16px] *:pointer-events-auto">
          <Button variant="secondary" size="sm" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            accent="blue"
            size="sm"
            disabled={blocked}
            loading={pending}
            onClick={submit}
          >
            {WORDS[mode].submit}
          </Button>
        </div>
      </div>
    </section>
  )
}

export { EventForm }
export type { EventFormMode }
