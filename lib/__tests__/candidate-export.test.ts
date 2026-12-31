import { describe, expect, it } from 'vitest'

import { exportCandidates } from '@/lib/applications/export'

import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage } from '@/lib/applications/pipeline'

const STAGES = [{ id: 's1', name: 'Applied' }] as PipelineStage[]
const person = (extra: Partial<Applicant> = {}): Applicant =>
  ({
    id: 'a1',
    name: 'Amara Okafor',
    email: 'amara@example.test',
    country: 'IE',
    submittedAt: '2026-10-15T10:00:00Z',
    stageId: 's1',
    experience: '4 yrs',
    company: 'Northwind',
    links: [{ kind: 'website', url: 'https://amara.example.test' }],
    ...extra,
  }) as Applicant

describe('exporting candidates', () => {
  it('writes a heading and a line each', () => {
    expect(exportCandidates([person()], STAGES, 'csv')).toBe(
      'Name,Email,Stage,Applied on,Location,Experience,Company,Links\n' +
        'Amara Okafor,amara@example.test,Applied,2026-10-15,Ireland,4 yrs,Northwind,https://amara.example.test',
    )
  })

  it('quotes commas, quotes and line breaks', () => {
    const csv = exportCandidates([person({ company: 'A, "B"\r\nC' })], STAGES, 'csv')
    expect(csv).toContain('"A, ""B""\r\nC"')
  })

  it('never lets a candidate’s own words run as a formula', () => {
    for (const name of ['=1+1', '+1', '-1', '@SUM(A1)', ' =1+1', '\t=1+1']) {
      const line = exportCandidates([person({ name })], STAGES, 'csv').split('\n')[1]
      expect(line?.startsWith("'")).toBe(true)
    }
  })

  it('keeps the words as they are in JSON', () => {
    const [item] = JSON.parse(exportCandidates([person({ name: '=1+1' })], STAGES, 'json'))
    expect(item).toMatchObject({ name: '=1+1', stage: 'Applied', location: 'Ireland' })
  })
})
