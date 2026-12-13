import { describe, expect, it } from 'vitest'

import { formatEventTime } from '../event-row/event-time'

const now = new Date('2026-12-08T09:00:00Z')
const at = (start: string, end: string, zone = 'Europe/London', from = now) =>
  formatEventTime(new Date(start), new Date(end), from, zone)

describe('formatEventTime', () => {
  it('writes the time and length as Figma does', () => {
    expect(at('2026-12-11T11:45:00Z', '2026-12-11T13:00:00Z')).toEqual({
      month: 'Dec',
      day: '11',
      when: 'Fri',
      time: '11:45am - 1:00pm',
      duration: '1hr 15 min',
    })
  })

  it.each([
    ['2026-12-08', 'Today'],
    ['2026-12-09', 'Tomorrow'],
    ['2026-12-11', 'Fri'],
    ['2026-12-07', 'Mon'],
    ['2027-12-11', 'DEC 11, 2027'],
  ])('%s starts with %s', (date, when) => {
    expect(at(`${date}T11:45:00Z`, `${date}T13:00:00Z`).when).toBe(when)
  })

  it('New Year’s Day is Tomorrow on New Year’s Eve', () => {
    const eve = new Date('2026-12-31T12:00:00Z')
    expect(at('2027-01-01T11:00:00Z', '2027-01-01T12:00:00Z', 'Europe/London', eve).when).toBe(
      'Tomorrow',
    )
  })

  it('reads the day in the event’s zone', () => {
    const late = at('2026-12-08T23:30:00Z', '2026-12-09T00:30:00Z', 'Africa/Lagos')
    expect(late).toMatchObject({ day: '9', when: 'Tomorrow', time: '12:30am - 1:30am' })
  })

  it.each([
    [45, '45 min'],
    [60, '1hr'],
    [90, '1hr 30 min'],
    [0, '0 min'],
  ])('%i minutes is %s', (minutes, text) => {
    const start = Date.parse('2026-12-08T10:00:00Z')
    expect(formatEventTime(new Date(start), new Date(start + minutes * 60_000), now).duration).toBe(
      text,
    )
  })
})
