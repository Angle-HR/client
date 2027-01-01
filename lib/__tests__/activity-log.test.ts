import { describe, expect, it } from 'vitest'

import {
  activityLines,
  filterLines,
  groupLines,
  type LogLine,
  type LogSources,
} from '@/lib/applications/activity-log'
import { toActivity, toStage, type Note } from '@/lib/applications/pipeline'

import type { ApplicantDetail } from '@/lib/applications/api'
import type { Interview, Message, Offer } from '@/lib/applications/communications'

// A Tuesday.
const NOW = new Date(2026, 11, 29, 12, 0)
const at = (month: number, day: number, hour = 10, seconds = 0) =>
  new Date(2026, month - 1, day, hour, 0, seconds).toISOString()

const STAGES = [
  { id: 's1', key: 'applied', name: 'Applied', kind: 'applied' },
  { id: 's2', key: 'shortlisted', name: 'Shortlisted', kind: 'shortlisted' },
  { id: 's3', key: 'hired', name: 'Hired', kind: 'hired' },
  { id: 's4', key: 'disqualified', name: 'Disqualified', kind: 'disqualified' },
].map(toStage)

type Event = Parameters<typeof toActivity>[0]
const JERRY = { actor_id: 'u1', actor_name: 'Jerry Ol' }

/** Newest first, as the server sends them; ids are given here. */
function lines(events: Event[], more: Partial<LogSources> = {}): LogLine[] {
  return activityLines({
    items: events.map((event, i) => toActivity({ id: events.length - i, ...event })),
    complete: true,
    candidateName: 'Sofia Martinez',
    jobTitle: 'Product Designer',
    application: undefined,
    stages: STAGES,
    reasons: [{ code: 'experience', label: 'Not enough experience' }],
    messages: [],
    interviews: [],
    offers: [],
    now: NOW,
    ...more,
  })
}

/** A line as it reads, person first. */
function said(line: LogLine | undefined): string {
  if (!line) return ''
  const who = line.actor === 'candidate' ? 'Sofia Martinez' : line.actor?.name
  return [who, ...line.words.map((word) => word.text)].filter(Boolean).join(' ')
}
const detail = (line: LogLine | undefined) =>
  Object.fromEntries((line?.details ?? []).map(({ label, value }) => [label, value]))

const application = (extra: Partial<ApplicantDetail>) => extra as ApplicantDetail
const message = (extra: Partial<Message>) =>
  ({
    id: 'm1',
    subject: 'Follow up',
    status: 'sent',
    senderId: 'u1',
    error: '',
    ...extra,
  }) as Message

describe('stages', () => {
  it('says who moved whom, from where to where', () => {
    const [move] = lines([
      {
        type: 'stage_changed',
        ...JERRY,
        created_at: at(12, 29),
        data: { from_stage: 'Applied', to_stage: 'Shortlisted', to_kind: 'shortlisted' },
      },
    ])
    expect(said(move)).toBe('Jerry Ol moved Sofia from Applied to Shortlisted')
    expect(move?.icon).toEqual({ stage: 'shortlisted' })
    // The row says it all.
    expect(move?.details ?? move?.link).toBeUndefined()
  })

  it('is one line for a decision and the stage it moved to, with the reason', () => {
    const decided = lines(
      [
        {
          type: 'stage_changed',
          ...JERRY,
          created_at: at(12, 29),
          data: {
            from_stage_id: 's2',
            to_stage_id: 's4',
            to_stage: 'Disqualified',
            to_kind: 'disqualified',
          },
        },
        {
          type: 'status_changed',
          ...JERRY,
          created_at: at(12, 29),
          data: { to: 'rejected', reason: 'experience' },
        },
        {
          type: 'message_queued',
          ...JERRY,
          created_at: at(12, 29),
          data: { message_id: 'm1', with_decision: true },
        },
      ],
      {
        application: application({ status: 'rejected', statusNote: 'Try again next year' }),
        messages: [message({})],
      },
    )
    expect(decided.map(said)).toEqual([
      'Jerry Ol disqualified Sofia · Not enough experience',
      'Jerry Ol sent Follow up',
    ])
    expect(detail(decided[0])).toEqual({
      Reason: 'Not enough experience',
      Note: 'Try again next year',
      'Rejection email': 'Sent',
    })
    expect(decided[0]?.restoreTo?.name).toBe('Shortlisted')
  })

  it('says who an email was forwarded to', () => {
    const [line] = lines(
      [
        {
          type: 'message_forwarded',
          ...JERRY,
          created_at: at(12, 29),
          data: { message_id: 'm1', to_names: ['Grace Kim', 'Tom Reed'], note: 'Look' },
        },
      ],
      { messages: [message({})] },
    )
    expect(said(line!)).toBe('Jerry Ol forwarded Follow up to Grace Kim, Tom Reed')
  })

  it('offers no way back, and no note, on a disqualification since undone', () => {
    const log = lines(
      [
        {
          type: 'stage_changed',
          ...JERRY,
          created_at: at(12, 29),
          data: { from_stage: 'Disqualified', to_stage: 'Shortlisted', to_kind: 'shortlisted' },
        },
        {
          type: 'stage_changed',
          ...JERRY,
          created_at: at(12, 28),
          data: { from_stage: 'Applied', to_stage: 'Disqualified', to_kind: 'disqualified' },
        },
      ],
      { application: application({ status: 'in_review', statusNote: 'old' }) },
    )
    expect(said(log[0])).toBe('Jerry Ol restored Sofia to Shortlisted')
    expect(log[1]?.restoreTo).toBeUndefined()
    expect(detail(log[1])).toEqual({ Reason: 'None given' })
  })

  it('says the candidate withdrew, whoever the server names', () => {
    const [left] = lines([
      { type: 'status_changed', created_at: at(12, 29), data: { to: 'withdrawn' } },
    ])
    expect(said(left)).toBe('Sofia Martinez withdrew their application')
  })

  it('adds the signing and refusal of an offer from the offer’s own dates', () => {
    const offers = [
      {
        id: 'o1',
        status: 'signed',
        signedAt: at(12, 28),
        signedName: 'Sofia M',
        startDate: '2027-01-11',
      },
      { id: 'o2', status: 'declined', declinedAt: at(12, 27), declineReason: 'Pay' },
    ] as unknown as Offer[]
    const log = lines(
      [{ type: 'offer_sent', ...JERRY, created_at: at(12, 26), data: { offer_id: 'o1' } }],
      { offers },
    )
    expect(log.map(said)).toEqual([
      'Sofia Martinez signed the offer',
      'Sofia Martinez declined the offer',
      'Jerry Ol sent an offer',
    ])
    expect(detail(log[2])).toEqual({
      Role: 'Product Designer',
      'Start date': '11 Jan 2027',
      Status: 'Signed',
    })
    expect(detail(log[1])).toMatchObject({ Reason: 'Pay' })
  })
})

describe('emails', () => {
  const queued = (data: object = {}): Event => ({
    type: 'message_queued',
    ...JERRY,
    created_at: at(12, 28),
    data: { message_id: 'm1', ...data },
  })
  const sent: Event = { type: 'message_sent', created_at: at(12, 29), data: { message_id: 'm1' } }

  it('is one line for an email written and sent', () => {
    const log = lines([sent, queued()], { messages: [message({ body: 'Hello\n\nSofia' })] })
    expect(log.map(said)).toEqual(['Jerry Ol sent Follow up'])
    expect(detail(log[0])).toEqual({ Sent: '28 Dec 2026, 10:00', Message: 'Hello\nSofia' })
    expect(log[0]?.link).toEqual({ label: 'Open email', target: { to: 'emails', messageId: 'm1' } })
  })

  it('is two for one that was scheduled, the second by the same person', () => {
    const log = lines([sent, queued({ scheduled: true })], {
      messages: [message({ scheduledAt: at(12, 29, 9) })],
    })
    expect(log.map(said)).toEqual([
      'Jerry Ol sent Follow up',
      'Jerry Ol scheduled Follow up for 29 Dec, 09:00',
    ])
  })

  it('says why one failed', () => {
    const [failed] = lines([queued()], {
      messages: [message({ status: 'failed', error: 'Address not found' })],
    })
    expect(said(failed)).toBe("Follow up wasn't sent")
    expect(failed?.icon).toEqual({ name: 'exclamation-triangle-outline', failed: true })
    expect(detail(failed)).toEqual({ Why: 'Address not found' })
  })

  it('leaves out the invite an interview sent', () => {
    expect(lines([sent, queued({ calendar: true })], { messages: [message({})] })).toEqual([])
  })
})

describe('events', () => {
  const event = (type: string, day: number, startsAt: string): Event => ({
    type,
    ...JERRY,
    created_at: at(12, day),
    data: { interview_id: 'i1', starts_at: startsAt },
  })
  const interviews = [{ id: 'i1', type: 'interview' }] as Interview[]

  it('shows the old time and the new when it moved', () => {
    const log = lines(
      [
        event('interview_updated', 29, at(12, 30, 14)),
        event('interview_updated', 28, at(12, 30, 9)),
        event('interview_scheduled', 27, at(12, 30, 9)),
      ],
      { interviews },
    )
    expect(log.map(said)).toEqual([
      'Jerry Ol moved the Interview to 30 Dec, 14:00',
      'Jerry Ol changed the Interview',
      'Jerry Ol scheduled an Interview for 30 Dec, 09:00',
    ])
    expect(detail(log[0])).toEqual({ From: '30 Dec 2026, 09:00', To: '30 Dec 2026, 14:00' })
  })

  it('says what an event is and where, with a link to it', () => {
    const [held, planned] = lines(
      [
        event('interview_completed', 29, at(12, 28, 14)),
        event('interview_scheduled', 27, at(12, 28, 14)),
      ],
      {
        interviews: [
          { id: 'i1', type: 'interview', title: 'First chat', location: 'Room 2' },
        ] as Interview[],
      },
    )
    expect(detail(planned)).toEqual({
      Event: 'First chat',
      'Planned for': '28 Dec 2026, 14:00',
      Where: 'Room 2',
    })
    expect(detail(held)).toMatchObject({ 'Held on': '28 Dec 2026, 14:00' })
    for (const line of [held, planned])
      expect(line?.link).toEqual({ label: 'Open event', target: { to: 'events' } })
  })

  it('has the year when it is another one', () => {
    const [planned] = lines(
      [event('interview_scheduled', 27, new Date(2027, 0, 5, 9).toISOString())],
      { interviews },
    )
    expect(said(planned)).toContain('for 5 Jan 2027, 09:00')
  })
})

describe('notes', () => {
  const added: Event = {
    type: 'note_added',
    ...JERRY,
    created_at: at(12, 29),
    data: { note_id: 'n1' },
  }

  it('shows what the note says, with a link to it', () => {
    const [note] = lines([added], { notes: [{ id: 'n1', body: 'Strong on SQL' }] as Note[] })
    expect(detail(note)).toEqual({ Note: 'Strong on SQL' })
    expect(note?.link).toEqual({ label: 'Open note', target: { to: 'notes', noteId: 'n1' } })
  })

  it('has no link to a note deleted since, but waits for the notes to say so', () => {
    expect(lines([added], { notes: [] })[0]).toMatchObject({
      details: [{ label: 'Note', value: 'No longer available' }],
      link: undefined,
    })
    expect(lines([added])[0]?.link).toBeDefined()
  })
})

describe('tags and compliance', () => {
  it('names the tags added and removed', () => {
    const [tags] = lines([
      {
        type: 'tags_changed',
        ...JERRY,
        created_at: at(12, 29),
        data: { added: ['Senior'], removed: ['A', 'B'] },
      },
    ])
    expect(said(tags)).toBe('Jerry Ol added the tag Senior and removed the tags A, B')
  })

  it('says what was changed about a candidate, from what to what', () => {
    const edited = (changes: unknown): LogLine | undefined =>
      lines([{ type: 'candidate_edited', ...JERRY, created_at: at(12, 29), data: { changes } }])[0]
    const line = edited([
      { field: 'email', from: 'sofa@example.com', to: 'sofia@example.com' },
      { field: 'phone', from: '', to: '+447700900123' },
      { field: 'shoe_size', from: '4', to: '5' },
    ])
    expect(said(line)).toBe('Jerry Ol changed email, phone number for Sofia')
    expect(detail(line)).toEqual({
      Email: 'sofa@example.com → sofia@example.com',
      'Phone number': 'None → +447700900123',
    })
    expect(said(edited(undefined))).toBe('Jerry Ol changed details for Sofia')
  })

  it('names the people assigned and taken off, and counts any who have left', () => {
    const [people] = lines(
      [
        {
          type: 'assignees_changed',
          ...JERRY,
          created_at: at(12, 29),
          data: { added: ['u2', 'gone'], removed: ['u3'] },
        },
      ],
      {
        people: [
          { id: 'u2', name: 'Bob Okafor' },
          { id: 'u3', name: 'Alice Morgan' },
        ],
      },
    )
    expect(said(people)).toBe('Jerry Ol assigned Bob Okafor, 1 person and unassigned Alice Morgan')
  })

  it('has the consent and the deletion date', () => {
    const log = lines([{ type: 'applied', created_at: at(12, 1) }], {
      application: application({
        source: 'linkedin',
        status: 'rejected',
        consentGivenAt: at(12, 1),
        decidedAt: at(12, 20),
        retentionUntil: '2027-12-20',
      }),
    })
    expect(filterLines(log, 'compliance').map(said)).toEqual([
      'Data will be deleted on 20 Dec 2027',
      'Sofia Martinez agreed to the privacy notice',
    ])
    expect(filterLines(log, 'stages').map(said)).toEqual(['Sofia Martinez applied via LinkedIn'])
    expect(filterLines(log, 'notes')).toEqual([])
  })

  it('keeps those dates back until the events around them are loaded', () => {
    const log = lines([{ type: 'note_added', ...JERRY, created_at: at(12, 20) }], {
      complete: false,
      application: application({ consentGivenAt: at(12, 1) }),
    })
    expect(log.map(said)).toEqual(['Jerry Ol added a note'])
  })

  it('still says something for an event it does not know', () => {
    expect(lines([{ type: 'brand_new', ...JERRY, created_at: at(12, 29) }]).map(said)).toEqual([
      'Jerry Ol made a change',
    ])
  })
})

describe('groups', () => {
  const on = (...days: Array<[number, number]>) =>
    groupLines(
      lines(days.map(([month, day]) => ({ type: 'note_added', created_at: at(month, day) }))),
      NOW,
    )

  it('is this week, last week, then a group a day, older ones closed', () => {
    const groups = on([12, 29], [12, 28], [12, 27], [12, 21], [12, 20], [10, 12])
    expect(
      groups.map(({ label, startsOpen, lines: { length } }) => [label, startsOpen, length]),
    ).toEqual([
      ['', true, 2],
      ['Last Week', true, 2],
      ['20 Dec 2026', false, 1],
      ['12 Oct 2026', false, 1],
    ])
  })

  it('opens the newest whatever its age', () => {
    expect(on([10, 12], [10, 11]).map((group) => group.startsOpen)).toEqual([true, false])
  })
})
