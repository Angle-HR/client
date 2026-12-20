// Follow, tags and stage moves (lib/mutations.ts) and job status changes
// (components/jobs/use-jobs-controller.ts) show before the server answers.
// These are the rules for how a cached list changes, checked on generated
// lists, filters and changes.
import { describe, expect, it } from 'vitest'

import { changeInList, fitsList, shiftStageCount } from '@/lib/applications/optimistic'
import { JOB_FIXTURES } from '@/lib/jobs/fixtures'
import { changeJobs, shiftJobCounts } from '@/lib/jobs/optimistic'
import { forAll, gen } from '@/lib/testing/property'

import type { Applicant } from '@/lib/applications/api'
import type { ApplicantPages, ListFilters } from '@/lib/applications/optimistic'
import type { Job, JobStatus } from '@/lib/jobs/types'
import type { Gen } from '@/lib/testing/property'

const IDS = ['a', 'b', 'c', 'd', 'e', 'f']
const STAGES = ['s1', 's2', 's3']
const TAGS = ['t1', 't2', 't3']

function applicant(id: string, stageId: string, followed: boolean, tagIds: string[]): Applicant {
  return {
    id,
    name: `Person ${id}`,
    email: `${id}@example.com`,
    country: 'GB',
    source: 'direct',
    status: 'received',
    flagCount: 0,
    hasFiles: false,
    isNew: false,
    submittedAt: `2026-12-0${IDS.indexOf(id) + 1}`,
    stageId,
    followed,
    noteCount: 0,
    tagIds,
    experience: '',
    company: '',
    links: [],
  }
}

const row = (id: string): Gen<Applicant> =>
  gen.map(
    gen.tuple<[string, boolean, string[]]>(
      gen.oneOf(...STAGES),
      gen.bool(),
      gen.array(gen.oneOf(...TAGS), 3),
    ),
    ([stageId, followed, tagIds]) => applicant(id, stageId, followed, [...new Set(tagIds)]),
  )

const filters: Gen<ListFilters> = gen.map(
  gen.tuple<[string | undefined, string | undefined, boolean, string | undefined]>(
    gen.frequency([2, gen.constant(undefined)], [1, gen.oneOf(...STAGES)]),
    gen.frequency([2, gen.constant(undefined)], [1, gen.oneOf(...TAGS)]),
    gen.bool(),
    gen.frequency([3, gen.constant(undefined)], [1, gen.constant('person')]),
  ),
  ([stage, tag, followed, q]) => ({
    ...(stage ? { stage } : {}),
    ...(tag ? { tag } : {}),
    ...(followed ? { followed: true } : {}),
    ...(q ? { q } : {}),
  }),
)

/**
 * A cached list: up to three pages of distinct rows that match its filters, as
 * the server sends them, and the row that changes (listed or not).
 */
const scene = gen.map(
  gen.tuple<[boolean[], number[], Applicant[], ListFilters, Applicant]>(
    gen.array(gen.bool(), IDS.length),
    gen.array(gen.int(0, 2), IDS.length),
    gen.tuple(...IDS.map(row)) as Gen<Applicant[]>,
    filters,
    row('a'),
  ),
  ([present, pageOf, rows, listFilters, changed]) => {
    const pages = [0, 1, 2].map((page) => ({
      items: rows.filter(
        (item, index) => present[index] && pageOf[index] === page && fitsList(item, listFilters),
      ),
      counts: {},
      stageCounts: {},
    }))
    const data: ApplicantPages = { pages, pageParams: [undefined, 'p2', 'p3'] }
    return { data, filters: listFilters, changed }
  },
)

const ids = (data: ApplicantPages): string[] =>
  data.pages.flatMap((page) => page.items.map((item) => item.id))

describe('changing one application in a cached list', () => {
  it('lists the changed row once when it fits, and not at all when it does not', () => {
    forAll(scene, ({ data, filters, changed }) => {
      const next = changeInList(data, filters, changed)
      const count = ids(next).filter((id) => id === changed.id).length
      const wasListed = ids(data).includes(changed.id)
      if (!fitsList(changed, filters)) expect(count).toBe(0)
      else if (wasListed || !filters.q) expect(count).toBe(1)
      // A search list can't be checked here, so a row is never added to one.
      else expect(count).toBe(0)
    })
  })

  it('shows the change itself, not the old row', () => {
    forAll(scene, ({ data, filters, changed }) => {
      const next = changeInList(data, filters, changed)
      for (const item of next.pages.flatMap((page) => page.items)) {
        if (item.id === changed.id) expect(item).toBe(changed)
      }
    })
  })

  it('leaves every other row where it was, and keeps the pages and their cursors', () => {
    forAll(scene, ({ data, filters, changed }) => {
      const next = changeInList(data, filters, changed)
      expect(next.pages).toHaveLength(data.pages.length)
      expect(next.pageParams).toEqual(data.pageParams)
      next.pages.forEach((page, index) => {
        const others = page.items.filter((item) => item.id !== changed.id)
        const before = data.pages[index]!.items.filter((item) => item.id !== changed.id)
        expect(others).toEqual(before)
      })
    })
  })

  it('returns the same list when nothing in it changes, so nothing redraws', () => {
    forAll(scene, ({ data, filters, changed }) => {
      if (ids(data).includes(changed.id) || fitsList(changed, filters)) return
      expect(changeInList(data, filters, changed)).toBe(data)
    })
  })

  it('putting the old row back gives the same rows as before', () => {
    forAll(scene, ({ data, filters, changed }) => {
      const old = data.pages.flatMap((page) => page.items).find((item) => item.id === changed.id)
      if (!old) return
      const back = changeInList(changeInList(data, filters, changed), filters, old)
      expect(new Set(ids(back))).toEqual(new Set(ids(data)))
    })
  })
})

describe('stage counts after a move', () => {
  const counts = gen.map(
    gen.tuple<[number, number, number]>(gen.int(0, 5), gen.int(0, 5), gen.int(0, 5)),
    ([a, b, c]) => ({ s1: a, s2: b, s3: c }),
  )
  const move = gen.tuple<[Record<string, number>, string, string]>(
    counts,
    gen.oneOf(...STAGES),
    gen.oneOf(...STAGES),
  )

  it('moves one from the old stage to the new one, never below zero', () => {
    forAll(move, ([before, from, to]) => {
      const after = shiftStageCount(before, from, to)
      if (from === to) return expect(after).toBe(before)
      expect(after[to]).toBe(before[to]! + 1)
      expect(after[from]).toBe(Math.max(before[from]! - 1, 0))
      for (const stage of STAGES.filter((stage) => stage !== from && stage !== to)) {
        expect(after[stage]).toBe(before[stage])
      }
    })
  })

  it('keeps the total when the old stage had someone in it', () => {
    forAll(move, ([before, from, to]) => {
      if (before[from] === 0) return
      const total = (record: Record<string, number>) =>
        Object.values(record).reduce((sum, value) => sum + value, 0)
      expect(total(shiftStageCount(before, from, to))).toBe(total(before))
    })
  })
})

describe('jobs after a status change', () => {
  const STATUSES: JobStatus[] = ['open', 'paused', 'draft', 'closed', 'archived']
  const status = gen.oneOf(...STATUSES)
  const jobs: Job[] = JOB_FIXTURES.map((job) => ({ ...job }))
  const changes = gen.map(
    gen.array(gen.tuple<[number, JobStatus]>(gen.int(0, jobs.length + 2), status), 4),
    (pairs) =>
      new Map(pairs.map(([index, to]) => [jobs[index]?.id ?? `missing-${index}`, { status: to }])),
  )

  it('changes only the jobs named, and keeps the order', () => {
    forAll(changes, (named) => {
      const next = changeJobs(jobs, named)
      expect(next.map((job) => job.id)).toEqual(jobs.map((job) => job.id))
      next.forEach((job, index) => {
        const change = named.get(job.id)
        expect(job).toEqual(change ? { ...jobs[index], ...change } : jobs[index])
      })
    })
  })

  it('returns the same list when none of its jobs is named, so nothing redraws', () => {
    expect(changeJobs(jobs, new Map([['missing', { status: 'open' }]]))).toBe(jobs)
  })

  it('moves one count per job, never below zero', () => {
    const counts = gen.map(gen.array(gen.int(0, 3), 5), (values) =>
      Object.fromEntries(STATUSES.map((key, index) => [key, values[index] ?? 0])),
    ) as Gen<Record<JobStatus, number>>
    forAll(
      gen.tuple<[Record<JobStatus, number>, Array<[JobStatus, JobStatus]>]>(
        counts,
        gen.array(gen.tuple<[JobStatus, JobStatus]>(status, status), 6),
      ),
      ([before, moves]) => {
        const after = shiftJobCounts(before, moves)
        for (const key of STATUSES) expect(after[key]).toBeGreaterThanOrEqual(0)
        const arriving = moves.filter(([from, to]) => from !== to)
        for (const key of STATUSES) {
          const into = arriving.filter(([, to]) => to === key).length
          expect(after[key]).toBeLessThanOrEqual(before[key] + into)
        }
      },
    )
  })

  it('moving there and back again gives the counts it started with, when each had the job', () => {
    forAll(gen.tuple<[JobStatus, JobStatus]>(status, status), ([from, to]) => {
      const before = { open: 2, paused: 2, draft: 2, closed: 2, archived: 2 }
      expect(shiftJobCounts(shiftJobCounts(before, [[from, to]]), [[to, from]])).toEqual(before)
    })
  })
})
