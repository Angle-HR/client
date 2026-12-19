// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { applyFilters, filterOptions } from '../jobs/filters'
import { assignedMessage, listNames, shortNames } from '../jobs/people'

import type { Job } from '../jobs/types'

const alice = { name: 'Alice', colour: 'green' } as const
const dylan = { name: 'Dylan', colour: 'orange' } as const
const samantha = { name: 'Samantha', colour: 'purple' } as const

describe('listNames', () => {
  it('joins with commas and a final "and"', () => {
    expect(listNames(['Alice'])).toBe('Alice')
    expect(listNames(['Alice', 'Dylan'])).toBe('Alice and Dylan')
    expect(listNames(['Alice', 'Samantha', 'Dylan'])).toBe('Alice, Samantha and Dylan')
  })
})

describe('assignedMessage', () => {
  it('matches the design copy for several jobs and people', () => {
    expect(
      assignedMessage(
        [{ title: 'Frontend Developer' }, { title: 'Content Strategist' }],
        [alice, samantha, dylan],
      ),
    ).toBe(
      'The Frontend Developer, and Content Strategist role has been assigned to Alice, Samantha and Dylan',
    )
  })

  it('handles a single job and person', () => {
    expect(assignedMessage([{ title: 'Data Analyst' }], [alice])).toBe(
      'The Data Analyst role has been assigned to Alice',
    )
  })
})

describe('jobs with several managers', () => {
  const job: Job = {
    id: 'j',
    title: 'Designer',
    department: 'Design',
    employmentType: 'Full-time',
    location: 'UK',
    workplace: 'Remote',
    status: 'open',
    managers: [alice, dylan],
    createdBy: alice,
    totalApplicants: 1,
    newApplicants: 0,
    postedAt: '2026-10-01',
    createdAt: '2026-10-01',
    lastModifiedAt: '2026-10-01',
    lastViewedAt: '2026-10-01',
  }

  it('match a manager filter on any of their managers', () => {
    expect(
      applyFilters([job], [{ field: 'managedBy', operator: 'is', values: ['Dylan'] }]),
    ).toHaveLength(1)
    expect(
      applyFilters([job], [{ field: 'managedBy', operator: 'isNot', values: ['Dylan'] }]),
    ).toHaveLength(0)
  })

  it('match "and" only when they have every chosen manager', () => {
    expect(
      applyFilters([job], [{ field: 'managedBy', operator: 'and', values: ['Alice', 'Dylan'] }]),
    ).toHaveLength(1)
    expect(
      applyFilters([job], [{ field: 'managedBy', operator: 'and', values: ['Alice', 'Bob'] }]),
    ).toHaveLength(0)
  })

  it('offer each manager as a filter option', () => {
    expect(filterOptions([job], 'managedBy').map((o) => o.value)).toEqual(['Alice', 'Dylan'])
  })
})

describe('shortNames', () => {
  it('names up to two people in full', () => {
    expect(shortNames([])).toBe('')
    expect(shortNames(['Alice'])).toBe('Alice')
    expect(shortNames(['Alice', 'Dylan'])).toBe('Alice and Dylan')
  })

  it('counts everyone after the first two', () => {
    expect(shortNames(['Alice', 'Dylan', 'Kira'])).toBe('Alice, Dylan and 1 other')
    expect(shortNames(['Alice', 'Dylan', 'Kira', 'Sholly'])).toBe('Alice, Dylan and 2 others')
  })
})
