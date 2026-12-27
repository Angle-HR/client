import { beforeEach, describe, expect, it } from 'vitest'

import { toInterview, toOffer } from '@/lib/applications/communications'
import {
  moveBackQuestions,
  movesBack,
  skipInvite,
  skipsInvite,
  withdrawalNote,
} from '@/lib/applications/move-checks'
import { formatInterviewStart } from '@/lib/applications/time'

import type { ApplicationStatus } from '@/lib/applications/api'
import type { PipelineStage, StageKind } from '@/lib/applications/pipeline'

const KINDS: StageKind[] = ['applied', 'shortlisted', 'interview', 'offer', 'hired', 'disqualified']
const STAGES: PipelineStage[] = KINDS.map((kind, position) => ({
  id: kind,
  key: kind,
  name: kind,
  kind,
  position,
  count: 0,
  final: position > 3,
}))
const NOW = Date.parse('2026-11-01T09:00:00Z')
const booked = (id: string, day: number, status = 'scheduled') =>
  toInterview({ id, status, starts_at: `2026-11-${day}T14:00:00Z`, timezone: 'Europe/London' })

function ask(
  to: StageKind,
  offers: string[],
  interviews = [booked('late', 25), booked('soon', 20)],
  status: ApplicationStatus = 'in_review',
) {
  const found = moveBackQuestions({
    stages: STAGES,
    to: { id: to },
    status,
    offers: offers.map((state) => toOffer({ id: state, status: state })),
    interviews,
    now: NOW,
  })
  return { offer: found.offer?.id, interviews: found.interviews.map((item) => item.id) }
}

describe('movesBack', () => {
  it('compares places in the job’s own order', () => {
    expect(movesBack(STAGES, 'offer', { id: 'interview' })).toBe(true)
    expect(movesBack(STAGES, 'applied', { id: 'interview' })).toBe(false)
    expect(movesBack(STAGES, 'offer', { id: 'offer' })).toBe(false)
    expect(movesBack(STAGES, 'gone', { id: 'applied' })).toBe(false)
  })
})

describe('moveBackQuestions', () => {
  it('asks about a live offer and the interviews to come, soonest first', () => {
    expect(ask('shortlisted', ['withdrawn', 'sent'])).toEqual({
      offer: 'sent',
      interviews: ['soon', 'late'],
    })
    expect(ask('applied', ['draft']).offer).toBe('draft')
  })

  it('leaves the interviews alone when going back to Interview', () => {
    expect(ask('interview', ['viewed'])).toEqual({ offer: 'viewed', interviews: [] })
  })

  it('has nothing to ask of an offer that ended, or interviews held or cancelled', () => {
    const over = [
      toInterview({ id: 'held', status: 'scheduled', starts_at: '2026-10-20T14:00:00Z' }),
      booked('off', 22, 'cancelled'),
    ]
    expect(ask('shortlisted', ['declined', 'expired', 'withdrawn'], over)).toEqual({
      offer: undefined,
      interviews: [],
    })
  })

  it('counts a signed offer for someone hired', () => {
    expect(ask('interview', ['signed'], [], 'hired').offer).toBe('signed')
    expect(ask('interview', ['signed'], []).offer).toBeUndefined()
  })
})

describe('not asking about the invite again', () => {
  beforeEach(() => window.localStorage.clear())

  it('is kept per person and per job', () => {
    skipInvite('u1', 'j1')
    expect(skipsInvite('u1', 'j1')).toBe(true)
    expect(skipsInvite('u1', 'j2')).toBe(false)
    expect(skipsInvite('u2', 'j1')).toBe(false)
    skipInvite(undefined, 'j1')
    expect(skipsInvite(undefined, 'j1')).toBe(false)
  })
})

it('keeps the withdrawal’s reason, with the note under it', () => {
  expect(withdrawalNote('Other', '  ')).toBe('Offer withdrawn: Other')
  expect(withdrawalNote('Other', ' Moved ')).toBe('Offer withdrawn: Other\n\nMoved')
})

it('writes an interview’s start in the zone it was planned in', () => {
  expect(formatInterviewStart('2026-11-20T14:00:00Z', 'Europe/London')).toBe('Fri 20 Nov at 14:00')
  expect(formatInterviewStart('2026-11-20T14:00:00Z', 'America/New_York')).toBe(
    'Fri 20 Nov at 09:00',
  )
  expect(formatInterviewStart('', 'Europe/London')).toBe('')
})
