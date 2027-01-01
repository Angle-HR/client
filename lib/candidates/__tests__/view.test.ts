import { afterEach, describe, expect, it } from 'vitest'

import { toCandidatePage } from '../api'
import { backToCandidates, candidatesHref, fromCandidates, readOpened } from '../links'
import { keepListPosition, readListPosition } from '../list-position'
import {
  appliedFrom,
  candidateListParams,
  daysAgo,
  emptyKind,
  readView,
  toggled,
  viewHref,
  viewQuery,
  withTab,
  type CandidateListView,
} from '../view'

const JOB = '0b8f6c1e-6a1b-4c56-9d1c-2f0f5a1f7a11'
const APP = '7a0f1c22-1d4e-4e7a-8a9b-6f2f3b5c9d01'
const FULL: CandidateListView = {
  tab: 'all',
  q: 'priya & co',
  jobs: [JOB],
  stages: ['Interview', 'Reference, second'],
  sources: ['linkedin'],
  applied: '7d',
  tags: [APP],
  only: ['followed', 'starred', 'reviewed'],
  sort: 'name',
}

afterEach(() => window.sessionStorage.clear())

describe('the view in the address', () => {
  it('opens on In progress, newest first, with nothing in the address', () => {
    const view = readView('')
    expect(view).toEqual({
      tab: 'active',
      q: '',
      jobs: [],
      stages: [],
      sources: [],
      applied: null,
      tags: [],
      only: [],
      sort: 'newest',
    })
    expect(viewQuery(view)).toBe('')
  })

  it('reads back everything it writes', () => {
    expect(readView(viewQuery(FULL))).toEqual(FULL)
  })

  it('leaves out what it does not know, and stages where a tab has only one', () => {
    expect(readView('tab=grid&applied=never&sort=up&job=')).toEqual(readView(''))
    expect(readView('tab=hired&stage=Hired').stages).toEqual([])
  })

  it('clears Stage on another tab and keeps the rest', () => {
    expect(withTab(FULL, 'hired')).toEqual({ ...FULL, tab: 'hired', stages: [] })
  })
})

describe('what the server is asked', () => {
  const now = new Date(2026, 11, 31, 15, 30)

  it('repeats a key for each value, so a name with a comma stays whole', () => {
    const params = candidateListParams(FULL, now, 'next')
    expect(params.getAll('stage')).toEqual(['Interview', 'Reference, second'])
    expect(params.getAll('job')).toEqual([JOB])
    expect(params.get('cursor')).toBe('next')
    expect(params.get('applied_from')).toBe(new Date(2026, 11, 25).toISOString())
  })

  it('counts today as one of the days', () => {
    expect(appliedFrom('today', now)).toEqual(new Date(2026, 11, 31))
    expect(appliedFrom('30d', now)).toEqual(new Date(2026, 11, 2))
  })
})

describe('Applied', () => {
  const now = new Date(2026, 11, 31, 0, 10)
  it.each([
    [new Date(2026, 11, 31, 0, 1), 'Today'],
    // Twenty minutes ago, but the day before.
    [new Date(2026, 11, 30, 23, 50), 'Yesterday'],
    [new Date(2026, 11, 26, 12), '5 days ago'],
    // The clocks go back in between.
    [new Date(2026, 9, 1, 12), '91 days ago'],
    // A clock a little behind the server's.
    [new Date(2026, 11, 31, 0, 12), 'Today'],
  ])('%s is %s', (date, label) => {
    expect(daysAgo(date.toISOString(), now)).toBe(label)
  })
  it('says nothing for a missing date', () => expect(daysAgo('', now)).toBe(''))
})

describe('the empty message', () => {
  const plain = readView('')
  const searched = readView('q=priya')
  it('tells the four apart', () => {
    expect(emptyKind(plain, 0, false)).toBe('none')
    expect(emptyKind(searched, 0, false)).toBe('none')
    expect(emptyKind(plain, 4, true)).toBe('empty-tab')
    expect(emptyKind(searched, 4, true)).toBe('other-tabs')
    expect(emptyKind(searched, 4, false)).toBe('no-matches')
    expect(emptyKind(readView('tab=all&q=priya'), 4, true)).toBe('no-matches')
  })
})

describe('a profile over the list', () => {
  const open = { jobId: JOB, applicationId: APP, at: null }
  const query = (href: string): string => new URL(href, 'https://app.test').search

  it('is in the address, beside the list', () => {
    const asked = query(candidatesHref(FULL, open))
    expect(readOpened(asked)).toEqual(open)
    expect(readView(asked)).toEqual(FULL)
    const other = { ...open, at: JOB }
    expect(readOpened(query(candidatesHref(FULL, other)))).toEqual(other)
    expect(readOpened(viewQuery(FULL))).toBeNull()
    expect(candidatesHref(FULL)).toBe(viewHref(FULL))
  })

  it('is what a contract opened from it closes to', () => {
    const href = candidatesHref(FULL, open)
    const contract = new URLSearchParams(fromCandidates(query(href)))
    expect(backToCandidates(contract.toString())).toBe(href)
  })

  it('never leads anywhere else', () => {
    const params = new URLSearchParams({ from: 'candidates', list: '//evil.test/?tab=hired&x=1' })
    expect(backToCandidates(params.toString())).toBe('/dashboard/candidates')
    expect(backToCandidates('from=jobs')).toBeNull()
  })
})

describe('the place in the list', () => {
  it('is kept for the same view only', () => {
    keepListPosition({ query: 'tab=all', top: 900, rows: 75 })
    expect(readListPosition('tab=all')).toEqual({ query: 'tab=all', top: 900, rows: 75 })
    expect(readListPosition('')).toBeNull()
    keepListPosition(null)
    expect(readListPosition('tab=all')).toBeNull()
  })
})

it('names a missing name by email, and shows Withdrawn with the disqualified', () => {
  const page = toCandidatePage({
    items: [
      {
        name: ' ',
        email: 'a@example.test',
        application_id: APP,
        job_id: JOB,
        job_title: '',
        stage: 'Withdrawn',
        stage_kind: 'withdrawn',
        submitted_at: '',
        other_applications: 0,
      },
    ],
    options: { jobs: null, stages: [{ name: 'Task', kind: 'custom' }], sources: null },
    matches_in_other_tabs: false,
  })
  expect(page.items[0]).toMatchObject({
    name: 'a@example.test',
    // Left out by a server that doesn't name them.
    otherJobs: [],
    location: '',
    stage: { name: 'Withdrawn', kind: 'disqualified' },
  })
  expect(page.options?.stages).toEqual([{ name: 'Task', kind: 'custom', active: true }])
})

describe('the filters that are on or off', () => {
  const now = new Date(2026, 11, 31)
  const asked = (only: CandidateListView['only'], starred?: string[]) =>
    candidateListParams({ ...readView(''), only }, now, undefined, starred)

  it('swaps Reviewed with the two that exclude it', () => {
    expect(toggled(['unopened', 'starred'], 'reviewed')).toEqual(['starred', 'reviewed'])
    expect(toggled(['reviewed'], 'notReviewed')).toEqual(['notReviewed'])
    expect(toggled(['followed'], 'followed')).toEqual([])
    expect(readView('only=reviewed&only=unopened&only=nonsense').only).toEqual(['reviewed'])
  })

  it('asks for them as the server knows them', () => {
    expect(asked(['followed', 'notReviewed']).get('opened')).toBe('false')
    expect(asked(['followed']).get('followed')).toBe('true')
    expect(asked(['reviewed']).get('opened')).toBe('true')
  })

  it('sends the last hundred starred, and someone who isn’t there when nobody is', () => {
    const many = Array.from({ length: 120 }, (_, index) => `a${index}`)
    expect(asked(['starred'], many).getAll('application')).toEqual(many.slice(20))
    expect(asked(['starred']).getAll('application')).toEqual([
      '00000000-0000-0000-0000-000000000000',
    ])
    expect(asked([], many).has('application')).toBe(false)
  })
})
