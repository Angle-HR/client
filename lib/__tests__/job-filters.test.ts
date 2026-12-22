// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  applyFilters,
  applySort,
  conditionLabel,
  filterOperators,
  filterOptions,
  summariseValues,
} from '../jobs/filters'

import type { Job } from '../jobs/types'

const alice = { name: 'Alice', colour: 'green' } as const
const bob = { name: 'Bob', colour: 'yellow' } as const

function job(overrides: Partial<Job>): Job {
  return {
    id: 'job',
    title: 'Product Designer',
    department: 'Design',
    employmentType: 'Full-time',
    location: 'UK',
    workplace: 'Remote',
    status: 'open',
    managers: [alice],
    createdBy: alice,
    totalApplicants: 30,
    newApplicants: 7,
    postedAt: '2026-10-01',
    createdAt: '2026-10-01',
    lastModifiedAt: '2026-10-01',
    lastViewedAt: '2026-10-01',
    ...overrides,
  }
}

const jobs = [
  job({
    id: 'a',
    status: 'open',
    department: 'Design',
    managers: [alice],
    totalApplicants: 30,
    postedAt: '2026-10-05',
    createdAt: '2026-10-05',
    lastModifiedAt: '2026-10-05',
    lastViewedAt: '2026-10-05',
  }),
  job({
    id: 'b',
    status: 'paused',
    department: 'Marketing',
    managers: [bob],
    totalApplicants: 5,
    postedAt: '2026-09-20',
    createdAt: '2026-09-20',
    lastModifiedAt: '2026-09-20',
    lastViewedAt: '2026-09-20',
  }),
  job({
    id: 'c',
    status: 'draft',
    department: 'Design',
    managers: [bob],
    totalApplicants: 0,
    postedAt: '2025-01-10',
    createdAt: '2025-01-10',
    lastModifiedAt: '2025-01-10',
    lastViewedAt: '2025-01-10',
  }),
]

const ids = (list: Job[]) => list.map((j) => j.id)

describe('applyFilters', () => {
  it('lets everything through when no values are chosen', () => {
    expect(ids(applyFilters(jobs, [{ field: 'status', operator: 'is', values: [] }]))).toEqual([
      'a',
      'b',
      'c',
    ])
  })

  it('matches any of the chosen values', () => {
    expect(
      ids(applyFilters(jobs, [{ field: 'status', operator: 'is', values: ['open', 'draft'] }])),
    ).toEqual(['a', 'c'])
  })

  it('inverts with "is not"', () => {
    expect(
      ids(applyFilters(jobs, [{ field: 'team', operator: 'isNot', values: ['Design'] }])),
    ).toEqual(['b'])
  })

  it('requires every filter to pass', () => {
    expect(
      ids(
        applyFilters(jobs, [
          { field: 'team', operator: 'is', values: ['Design'] },
          { field: 'managedBy', operator: 'is', values: ['Bob'] },
        ]),
      ),
    ).toEqual(['c'])
  })

  it('matches Created on to the picked day, and buckets applicant counts into ranges', () => {
    expect(
      ids(applyFilters(jobs, [{ field: 'createdOn', operator: 'is', values: ['2026-10-05'] }])),
    ).toEqual(['a'])
    expect(
      ids(applyFilters(jobs, [{ field: 'createdOn', operator: 'isNot', values: ['2026-10-05'] }])),
    ).toEqual(['b', 'c'])
    expect(
      ids(applyFilters(jobs, [{ field: 'applicants', operator: 'is', values: ['0', '1-10'] }])),
    ).toEqual(['b', 'c'])
  })
})

describe('conditions', () => {
  it('reads as the menu does: "is not", never "not is"', () => {
    expect(conditionLabel('location', 'is')).toBe('is')
    expect(conditionLabel('location', 'isNot')).toBe('is not')
    expect(conditionLabel('createdBy', 'isNot')).toBe('not by')
    expect(conditionLabel('assignee', 'and')).toBe('and')
  })

  it('offers "and" only where a job can have several values', () => {
    expect(filterOperators('team')).toEqual(['is', 'isNot'])
    expect(filterOperators('managedBy')).toEqual(['is', 'isNot', 'and'])
  })
})

describe('jobs open in several places', () => {
  const places = [
    job({ id: 'both', location: 'UK, IE' }),
    job({ id: 'uk', location: 'UK' }),
    job({ id: 'none', location: '' }),
  ]
  const by = (operator: 'is' | 'isNot' | 'and', values: string[]) =>
    ids(applyFilters(places, [{ field: 'location', operator, values }]))

  it('matches each place by itself', () => {
    expect(by('is', ['UK'])).toEqual(['both', 'uk'])
    expect(by('isNot', ['IE'])).toEqual(['uk', 'none'])
    expect(by('and', ['UK', 'IE'])).toEqual(['both'])
  })

  it('lists each place once, and no blank one', () => {
    expect(filterOptions(places, 'location').map((o) => o.label)).toEqual(['IE', 'UK'])
  })
})

describe('filterOptions', () => {
  it('lists every status in a fixed order', () => {
    expect(filterOptions(jobs, 'status').map((o) => o.value)).toEqual([
      'open',
      'paused',
      'draft',
      'closed',
      'archived',
    ])
  })

  it('lists distinct values from the jobs, alphabetically, with avatars for people', () => {
    expect(filterOptions(jobs, 'team').map((o) => o.label)).toEqual(['Design', 'Marketing'])
    expect(filterOptions(jobs, 'managedBy')).toEqual([
      { value: 'Alice', label: 'Alice', avatarColour: 'green' },
      { value: 'Bob', label: 'Bob', avatarColour: 'yellow' },
    ])
  })
})

describe('summariseValues', () => {
  const options = filterOptions(jobs, 'managedBy')

  it('names a single value and counts the rest', () => {
    expect(summariseValues(options, ['Alice'])).toBe('Alice')
    expect(summariseValues(options, ['Alice', 'Bob'])).toBe('Alice and 1 other')
    expect(summariseValues(options, ['Alice', 'Bob', 'Cara'])).toBe('Alice and 2 others')
  })

  it('reads a picked Created on day as a date', () => {
    expect(summariseValues([], ['2026-06-17'])).toBe('17 Jun 2026')
  })
})

describe('applySort', () => {
  it('returns the list untouched without a sort', () => {
    expect(applySort(jobs, null)).toBe(jobs)
  })

  it('sorts numbers and names in either direction', () => {
    expect(ids(applySort(jobs, { field: 'totalApplicants', direction: 'asc' }))).toEqual([
      'c',
      'b',
      'a',
    ])
    expect(ids(applySort(jobs, { field: 'totalApplicants', direction: 'desc' }))).toEqual([
      'a',
      'b',
      'c',
    ])
    expect(ids(applySort(jobs, { field: 'managedBy', direction: 'asc' }))).toEqual(['a', 'b', 'c'])
  })

  it('sorts an accented name with its letter', () => {
    const named = ['Zoe', 'Élodie', 'Bob'].map((name) =>
      job({ id: name, createdBy: { name, colour: 'green' } }),
    )
    expect(ids(applySort(named, { field: 'createdBy', direction: 'asc' }))).toEqual([
      'Bob',
      'Élodie',
      'Zoe',
    ])
  })

  it('keeps jobs without a closing date last', () => {
    const dated = [job({ id: 'x' }), job({ id: 'y', closingDate: '2026-12-01' })]
    expect(ids(applySort(dated, { field: 'closingDate', direction: 'asc' }))).toEqual(['y', 'x'])
    expect(ids(applySort(dated, { field: 'closingDate', direction: 'desc' }))).toEqual(['y', 'x'])
  })
})
