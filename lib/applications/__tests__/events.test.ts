import { describe, expect, it } from 'vitest'

import {
  availabilitySummary,
  cleanSlug,
  freeSlug,
  defaultAvailability,
  eventStatus,
  groupEvents,
  isBookingSlug,
  nextRange,
  rangesProblem,
} from '../events'

import type { Interview } from '../communications'

const event = (id: string, startsAt: string, status = 'scheduled') =>
  ({ id, startsAt, endsAt: startsAt, status, attendees: [] }) as unknown as Interview
const person = (role: string, reply: string) =>
  ({ role, reply, userId: '', email: '', name: '' }) as Interview['attendees'][number]

describe('events', () => {
  it('upcoming comes soonest first, past and cancelled latest first', () => {
    const groups = groupEvents(
      [
        event('late', '2026-12-30T10:00:00Z'),
        event('soon', '2026-12-23T10:00:00Z'),
        event('old', '2026-12-01T10:00:00Z'),
        event('older', '2026-11-01T10:00:00Z'),
        event('held', '2026-12-25T10:00:00Z', 'completed'),
        event('off', '2026-12-24T10:00:00Z', 'cancelled'),
      ],
      new Date('2026-12-22T10:00:00Z'),
    )
    expect(groups.upcoming.map((item) => item.id)).toEqual(['soon', 'late'])
    expect(groups.past.map((item) => item.id)).toEqual(['held', 'old', 'older'])
    expect(groups.cancelled.map((item) => item.id)).toEqual(['off'])
  })

  it("the status is the candidate's reply, or everyone's in an internal meeting", () => {
    const status = (attendees: Interview['attendees'], state = 'scheduled') =>
      eventStatus({ attendees, status: state } as Interview)
    expect(status([person('candidate', 'accepted'), person('member', 'awaiting')])).toBe('accepted')
    expect(status([person('member', 'accepted'), person('member', 'awaiting')])).toBe('awaiting')
    expect(status([person('organizer', 'accepted')])).toBeUndefined()
    expect(status([person('candidate', '')])).toBeUndefined()
    expect(status([], 'cancelled')).toBe('cancelled')
  })
})

describe('booking hours and links', () => {
  it('sums up the hours', () => {
    const hours = defaultAvailability('Europe/London')
    expect(availabilitySummary(hours)).toBe('Mon-Fri, 09:00-17:00')
    hours.days[2]!.enabled = false
    expect(availabilitySummary(hours)).toBe('Mon-Tue, 09:00-17:00; Thu-Fri, 09:00-17:00')
  })

  it('a new slot never overlaps and never runs past midnight', () => {
    const ranges = [{ from: '09:00', to: '17:00' }]
    for (let range = nextRange(ranges); range; range = nextRange(ranges)) ranges.push(range)
    expect(rangesProblem(ranges)).toBe('')
    expect(ranges.every((range) => range.to < '24:00')).toBe(true)
  })

  it('catches hours that end first or overlap', () => {
    expect(rangesProblem([{ from: '10:00', to: '10:00' }])).toMatch(/after the start/)
    expect(
      rangesProblem([
        { from: '12:00', to: '14:00' },
        { from: '09:00', to: '13:00' },
      ]),
    ).toMatch(/overlap/)
  })

  it('takes a pasted address, and refuses what an address cannot hold', () => {
    expect(cleanSlug(' https://book.tryopenhr.com/ol/2323 ')).toBe('ol/2323')
    expect(isBookingSlug('ol/2323')).toBe(true)
    expect(isBookingSlug('ol//23')).toBe(false)
    expect(isBookingSlug('a b')).toBe(false)
  })
})

it('gives a new booking link the first ending that is free', () => {
  expect(freeSlug('design', [])).toBe('design')
  expect(freeSlug('design', ['Design'])).toBe('design-2')
  expect(freeSlug('design', ['design', 'design-2', 'design-4'])).toBe('design-3')
})
