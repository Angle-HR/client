import { describe, expect, it } from 'vitest'

import { toApplicant } from '../api'
import { DEFAULT_SORT, experienceYears, sortApplicants, sortsOnPage } from '../sort'

import type { PipelineStage } from '../pipeline'

const stage = (id: string, position: number): PipelineStage => ({
  id,
  key: id,
  name: id,
  kind: 'custom' as PipelineStage['kind'],
  position,
  count: 0,
  final: false,
})
const STAGES = [stage('applied', 1), stage('interview', 2), stage('hired', 3)]
const row = (id: string, day: number, experience: string, stageId: string) =>
  toApplicant({ id, submitted_at: `2026-12-0${day}`, experience, stage_id: stageId })
const ROWS = [
  row('a', 1, '10 yrs', 'hired'),
  row('b', 2, '', 'applied'),
  row('c', 3, '2 yrs', 'gone'),
  row('d', 4, '10 yrs', 'applied'),
  row('e', 5, '1 yr', 'interview'),
]
const order = (...sort: ['date' | 'experience' | 'stage', 'asc' | 'desc']): string =>
  sortApplicants(ROWS, { field: sort[0], direction: sort[1] }, STAGES)
    .map((item) => item.id)
    .join('')

describe('sorting candidates', () => {
  it('sorts by the date applied', () => {
    expect(order('date', 'desc')).toBe('edcba')
    expect(order('date', 'asc')).toBe('abcde')
  })

  it('sorts by years as numbers, ties newest first, unknown last both ways', () => {
    expect(order('experience', 'desc')).toBe('daceb')
    expect(order('experience', 'asc')).toBe('ecdab')
  })

  it("sorts by the pipeline's order, a removed stage last both ways", () => {
    expect(order('stage', 'asc')).toBe('dbeac')
    expect(order('stage', 'desc')).toBe('aedbc')
  })

  it('reads the ways people write their experience', () => {
    expect(['4 yrs', '10+ years', '3-5 years', '6 months', '1.5'].map(experienceYears)).toEqual([
      4, 10, 3, 0.5, 1.5,
    ])
    expect(experienceYears('2 years 6 months')).toBe(2.5)
    expect(experienceYears('Student')).toBeNull()
  })

  it("only leaves the server's own order to the server", () => {
    expect(sortsOnPage(DEFAULT_SORT)).toBe(false)
    expect(sortsOnPage({ field: 'date', direction: 'asc' })).toBe(true)
    expect(sortsOnPage({ field: 'stage', direction: 'desc' })).toBe(true)
  })
})
