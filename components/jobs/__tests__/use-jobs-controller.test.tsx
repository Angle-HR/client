// A job's status change (a board drop, or a status picked from a menu) shows
// at once. The server's answer then keeps it, or puts back the jobs it refused.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useJobsController } from '@/components/jobs/use-jobs-controller'
import { JOB_FIXTURES } from '@/lib/jobs/fixtures'
import { queryKeys } from '@/lib/query-keys'

import type { Job, JobStatus } from '@/lib/jobs/types'
import type { ReactNode } from 'react'

const AFTER: Record<string, JobStatus> = {
  pause: 'paused',
  resume: 'open',
  reopen: 'open',
  publish: 'open',
  close: 'closed',
  archive: 'archived',
  'to-draft': 'draft',
}

/** A fake hiring API: its jobs, the calls held until `release()`, and the jobs it refuses to change. */
const server = vi.hoisted(() => ({
  jobs: [] as Job[],
  held: [] as Array<{ name: string; go: () => void }>,
  hold: new Set<string>(),
  refuse: new Set<string>(),
  listReads: 0,
}))

/** Waits for `release()` when calls named `name` are held. */
function maybeHold(name: string): Promise<void> {
  if (!server.hold.has(name)) return Promise.resolve()
  return new Promise((go) => server.held.push({ name, go }))
}

function change(id: string, action: string): void {
  const job = server.jobs.find((item) => item.id === id)
  if (!job || server.refuse.has(id)) throw new Error('That job cannot be changed')
  job.status = AFTER[action] ?? job.status
  job.revision = (job.revision ?? 0) + 1
}

vi.mock('@/lib/requests', () => ({
  requests: {
    getJobs: async () => {
      server.listReads += 1
      await maybeHold('getJobs')
      return server.jobs.map((job) => ({ ...job }))
    },
    transitionJob: async (id: string, action: string) => {
      await maybeHold('transitionJob')
      change(id, action)
    },
    bulkJobs: async (action: string, ids: string[]) => {
      await maybeHold('bulkJobs')
      const done = ids.filter((id) => !server.refuse.has(id))
      for (const id of done) change(id, action)
      return {
        action,
        done: done.map((id) => ({ id })),
        skipped: ids.filter((id) => server.refuse.has(id)).map((id) => ({ id, reason: 'Refused' })),
      }
    },
  },
}))

function countsOf(jobs: Job[]): Record<JobStatus, number> {
  const counts = { open: 0, paused: 0, draft: 0, closed: 0, archived: 0 }
  for (const job of jobs) counts[job.status] += 1
  return counts
}

function release(name?: string): Promise<void> {
  return act(async () => {
    const now = server.held.filter((item) => !name || item.name === name)
    server.held = server.held.filter((item) => !now.includes(item))
    for (const { go } of now) go()
  })
}

async function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // The page's tab counts, cached as the page would have them.
  client.setQueryData(queryKeys.jobCounts, countsOf(server.jobs))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const view = renderHook(() => useJobsController(), { wrapper })
  await waitFor(() => expect(view.result.current.jobs).toHaveLength(server.jobs.length))
  const statusOf = (id: string) => view.result.current.jobs.find((job) => job.id === id)?.status
  const counts = () => client.getQueryData<Record<JobStatus, number>>(queryKeys.jobCounts)!
  return { ...view, client, statusOf, counts }
}

const OPEN = JOB_FIXTURES.filter((job) => job.status === 'open').map((job) => job.id)

beforeEach(() => {
  server.jobs = JOB_FIXTURES.map((job) => ({ ...job, revision: 1 }))
  server.held = []
  server.hold = new Set()
  server.refuse = new Set()
  server.listReads = 0
})
afterEach(cleanup)

describe('changing a job status', () => {
  it('moves the job and the counts before the server answers', async () => {
    const { result, statusOf, counts } = await setup()
    const before = counts()
    server.hold.add('transitionJob')
    act(() => void result.current.applyStatus([OPEN[0]!], 'paused'))

    await waitFor(() => expect(statusOf(OPEN[0]!)).toBe('paused'))
    expect(server.held).toHaveLength(1)
    expect(counts().open).toBe(before.open - 1)
    expect(counts().paused).toBe(before.paused + 1)

    await release()
    await waitFor(() => expect(result.current.toast?.kind).toBe('undoable'))
    expect(statusOf(OPEN[0]!)).toBe('paused')
  })

  it('a reload already on its way does not pull the job back', async () => {
    const { result, client, statusOf } = await setup()
    server.hold.add('getJobs')
    act(() => void client.invalidateQueries({ queryKey: queryKeys.jobs }))
    await waitFor(() => expect(server.held).toHaveLength(1))

    server.hold.add('transitionJob')
    act(() => void result.current.applyStatus([OPEN[0]!], 'paused'))
    await waitFor(() => expect(statusOf(OPEN[0]!)).toBe('paused'))
    // That reload answers from before the change. Updates arrive on a timer.
    await release('getJobs')
    await act(() => new Promise((done) => setTimeout(done, 20)))
    expect(statusOf(OPEN[0]!)).toBe('paused')

    server.hold.delete('getJobs')
    await release()
    await waitFor(() => expect(result.current.toast?.kind).toBe('undoable'))
    expect(statusOf(OPEN[0]!)).toBe('paused')
  })

  it('puts back a job the server refuses, and says so', async () => {
    const { result, statusOf, counts } = await setup()
    const before = counts()
    server.hold.add('transitionJob')
    server.refuse.add(OPEN[0]!)
    // Hold the reload too, so the job has to go back by itself.
    server.hold.add('getJobs')
    act(() => void result.current.applyStatus([OPEN[0]!], 'paused'))
    await waitFor(() => expect(statusOf(OPEN[0]!)).toBe('paused'))

    await release('transitionJob')
    await waitFor(() => expect(result.current.toast?.kind).toBe('error'))
    expect(statusOf(OPEN[0]!)).toBe('open')
    expect(counts()).toEqual(before)
    await release()
  })

  it('of several moved together, puts back only the ones the server skipped', async () => {
    const { result, statusOf, counts } = await setup()
    const before = counts()
    server.hold.add('bulkJobs')
    server.hold.add('getJobs')
    server.refuse.add(OPEN[1]!)
    act(() => void result.current.applyStatus([OPEN[0]!, OPEN[1]!], 'closed'))
    await waitFor(() => expect(statusOf(OPEN[1]!)).toBe('closed'))
    expect(statusOf(OPEN[0]!)).toBe('closed')

    await release('bulkJobs')
    await waitFor(() => expect(statusOf(OPEN[1]!)).toBe('open'))
    expect(statusOf(OPEN[0]!)).toBe('closed')
    expect(counts().open).toBe(before.open - 1)
    expect(counts().closed).toBe(before.closed + 1)
    await release()
  })

  it('says it is done when the server answers, without waiting for the reload', async () => {
    const { result } = await setup()
    server.hold.add('getJobs')
    act(() => void result.current.applyStatus([OPEN[0]!], 'paused'))
    await waitFor(() => expect(result.current.toast?.kind).toBe('undoable'))
    expect(server.held.map((item) => item.name)).toEqual(['getJobs'])
    await release()
  })

  it('asks the server for the new revision before the next change to a moved job', async () => {
    const { result, client } = await setup()
    server.hold.add('getJobs')
    act(() => void result.current.applyStatus([OPEN[0]!], 'paused'))
    await waitFor(() => expect(result.current.toast?.kind).toBe('undoable'))
    const cached = client.getQueryData<Job[]>(queryKeys.jobList({}))!
    expect(cached.find((job) => job.id === OPEN[0])?.revision).toBeUndefined()
    await release()
  })

  it('Undo puts the job back at once, and keeps it moved if the server refuses', async () => {
    const { result, statusOf } = await setup()
    act(() => void result.current.applyStatus([OPEN[0]!], 'paused'))
    await waitFor(() => expect(result.current.toast?.kind).toBe('undoable'))
    await waitFor(() => expect(server.listReads).toBeGreaterThan(1))

    server.hold.add('transitionJob')
    server.hold.add('getJobs')
    server.refuse.add(OPEN[0]!)
    act(() => result.current.toast?.onUndo?.())
    await waitFor(() => expect(statusOf(OPEN[0]!)).toBe('open'))
    expect(server.held.map((item) => item.name)).toEqual(['transitionJob'])

    await release('transitionJob')
    await waitFor(() => expect(statusOf(OPEN[0]!)).toBe('paused'))
    expect(result.current.toast?.kind).toBe('error')
    await release()
  })
})
