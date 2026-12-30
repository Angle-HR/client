import { describe, expect, it } from 'vitest'

import {
  sendPresets,
  sendTimeAt,
  sendTimeLabel,
  sendTimeProblem,
} from '@/lib/applications/send-later'
import { browserZone, localInput } from '@/lib/applications/time'

const times = (now: Date) => sendPresets(now).map((preset) => localInput(new Date(preset.at)))

describe('the quick times', () => {
  it('are tomorrow at 09:00 and 13:00, and the next Monday at 09:00', () => {
    expect(times(new Date(2026, 11, 30, 16))).toEqual([
      '2026-12-31T09:00',
      '2026-12-31T13:00',
      '2027-01-04T09:00',
    ])
  })

  it('are never twice the same, nor in the past, on any day of the week', () => {
    for (let day = 1; day <= 7; day++) {
      const now = new Date(2026, 10, day, 23, 59, 30)
      const presets = sendPresets(now)
      expect(new Set(presets.map((preset) => preset.at)).size).toBe(3)
      expect(new Date(presets[2]!.at).getDay()).toBe(1)
      for (const preset of presets) expect(sendTimeProblem(preset.at, now.getTime())).toBe('')
    }
  })
})

describe('a time of your own', () => {
  const now = Date.parse('2026-12-30T12:00:00Z')

  it('is a minute to 90 days ahead, as the server has it', () => {
    expect(sendTimeProblem('', now)).toBe('Pick a date and a time.')
    expect(sendTimeProblem('2026-12-30T12:00:59Z', now)).toContain('has passed')
    expect(sendTimeProblem('2026-12-30T12:01:00Z', now)).toBe('')
    expect(sendTimeProblem('2027-03-30T12:00:00Z', now)).toBe('')
    expect(sendTimeProblem('2027-03-30T12:00:01Z', now)).toContain('90 days')
  })

  it('is read in the zone it was picked in, and says which when it is not theirs', () => {
    const at = sendTimeAt('2026-12-31', '09:00', 'America/New_York')
    expect(at).toBe('2026-12-31T14:00:00.000Z')
    expect(sendTimeAt('2026-12-31', '', 'UTC')).toBe('')
    const zone = browserZone() === 'America/New_York' ? 'Asia/Tokyo' : 'America/New_York'
    expect(sendTimeLabel({ at, zone })).toMatch(/ at \d\d:\d\d, (New York|Tokyo)$/)
    expect(sendTimeLabel({ at, zone: browserZone() })).toMatch(/^Thu 31 Dec at \d\d:\d\d$/)
  })
})
