// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  validateTemplateDetails,
  exportTemplates,
  groupTemplates,
  pinAction,
  searchTemplates,
  sortTemplates,
} from '../jobs/templates'

import type { JobTemplate } from '../jobs/templates'

const me = { name: 'Alice', colour: 'green' } as const

function template(overrides: Partial<JobTemplate>): JobTemplate {
  return {
    id: 't',
    title: 'Frontend Developer',
    department: 'Development',
    employmentType: 'Full-time',
    createdBy: me,
    visibility: 'Everyone',
    timesUsed: 3,
    lastUsedAt: '2026-10-01',
    pinned: false,
    ownedByMe: true,
    ...overrides,
  }
}

describe('groupTemplates', () => {
  it('puts pinned before others and drops empty groups', () => {
    const groups = groupTemplates([template({ id: 'a' }), template({ id: 'b', pinned: true })])
    expect(groups.map((g) => [g.key, g.templates.map((t) => t.id)])).toEqual([
      ['pinned', ['b']],
      ['others', ['a']],
    ])
    expect(groupTemplates([template({})]).map((g) => g.key)).toEqual(['others'])
  })

  it('keeps the order given within each group', () => {
    const groups = groupTemplates([
      template({ id: 'a' }),
      template({ id: 'b', pinned: true }),
      template({ id: 'c' }),
    ])
    expect(groups.map((g) => g.templates.map((t) => t.id))).toEqual([['b'], ['a', 'c']])
  })

  // Figma: a copy goes under its original (8928:542888); copies of several go
  // under the last of them, in their order (8928:570848).
  it('puts copies made this visit under their originals', () => {
    const list = ['fd', 'cs', 'se', 'fd2', 'cs2'].map((id) => template({ id }))
    const ids = (placements: Parameters<typeof groupTemplates>[1]) =>
      groupTemplates(list, placements)[0]!.templates.map((t) => t.id)
    expect(ids([{ after: 'fd', ids: ['fd2'] }])).toEqual(['fd', 'fd2', 'cs', 'se', 'cs2'])
    expect(ids([{ after: 'cs', ids: ['fd2', 'cs2'] }])).toEqual(['fd', 'cs', 'fd2', 'cs2', 'se'])
  })

  it('leaves a copy in its own place when its original is in the other group', () => {
    const groups = groupTemplates(
      [template({ id: 'p', pinned: true }), template({ id: 'x' }), template({ id: 'copy' })],
      [{ after: 'p', ids: ['copy'] }],
    )
    expect(groups.map((g) => g.templates.map((t) => t.id))).toEqual([['p'], ['x', 'copy']])
  })
})

describe('pinAction (Figma Template Multi Actions, 8928:567794)', () => {
  it('is Pin when none is pinned, Unpin when all are, and neither for a mix', () => {
    expect(pinAction([template({}), template({})])).toBe('pin')
    expect(pinAction([template({ pinned: true })])).toBe('unpin')
    expect(pinAction([template({ pinned: true }), template({})])).toBeNull()
    expect(pinAction([])).toBeNull()
  })
})

describe('searchTemplates', () => {
  it('ranks title matches above department matches', () => {
    const list = [
      template({ id: 'a', title: 'Brand Lead', department: 'Design' }),
      template({ id: 'b', title: 'Design Manager', department: 'Product' }),
    ]
    expect(searchTemplates(list, 'design').map((t) => t.id)).toEqual(['b', 'a'])
  })
})

describe('exportTemplates', () => {
  it('writes CSV with a header', () => {
    const [header, row] = exportTemplates([template({})], 'csv').split('\n')
    expect(header).toBe(
      'Title,Department,Employment type,Created by,Visibility,Times used,Last used',
    )
    expect(row).toBe('Frontend Developer,Development,Full-time,Alice,Everyone,3,2026-10-01')
  })
})

describe('sortTemplates', () => {
  const list = [
    template({ id: 'a', title: 'Zebra', timesUsed: 1, lastUsedAt: '2026-01-01' }),
    template({ id: 'b', title: 'Apple', timesUsed: 9, lastUsedAt: '2025-01-01' }),
    template({ id: 'c', title: 'Mango', timesUsed: 4, lastUsedAt: '2026-06-01' }),
  ]
  const ids = (sort: Parameters<typeof sortTemplates>[1]) =>
    sortTemplates(list, sort).map((t) => t.id)

  it('orders by use, recency, creation and name', () => {
    expect(ids('mostUsed')).toEqual(['b', 'c', 'a'])
    expect(ids('recentlyUsed')).toEqual(['c', 'a', 'b'])
    expect(ids('recentlyCreated')).toEqual(['c', 'b', 'a'])
    expect(ids('name')).toEqual(['b', 'c', 'a'])
  })
})

describe('saving job details as a template', () => {
  it('accepts a name and an optional plain description', () => {
    expect(
      validateTemplateDetails({ name: '🎨 Product design Template', description: '' }, []),
    ).toEqual({})
    expect(
      validateTemplateDetails(
        { name: 'Designer', description: "For the team's design hires." },
        [],
      ),
    ).toEqual({})
  })

  it('refuses an empty or duplicate name', () => {
    expect(validateTemplateDetails({ name: '  ', description: '' }, []).name).toBe(
      'Enter a name for the template.',
    )
    expect(validateTemplateDetails({ name: 'designer', description: '' }, ['Designer']).name).toBe(
      'A template with this name already exists.',
    )
  })

  it('holds the description to its hint: no special characters, 30 words', () => {
    expect(
      validateTemplateDetails({ name: 'A', description: 'Great #1 role!' }, []).description,
    ).toBe('Remove special characters from the description.')
    const long = Array.from({ length: 31 }, () => 'word').join(' ')
    expect(validateTemplateDetails({ name: 'A', description: long }, []).description).toBe(
      'Keep the description to 30 words or fewer.',
    )
  })
})
