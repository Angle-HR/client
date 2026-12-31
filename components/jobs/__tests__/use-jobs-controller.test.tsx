// A job's status change (a board drop, or a status picked from a menu) shows
// at once. The server's answer then keeps it, or puts back the jobs it refused.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useJobsController } from '@/components/jobs/use-jobs-controller'
import { leaveNote } from '@/lib/contracts/paths'
import { JOB_FIXTURES } from '@/lib/jobs/fixtures'
import { queryKeys } from '@/lib/query-keys'

import type { Job, JobManager, JobStatus } from '@/lib/jobs/types'
import type { ReactNode } from 'react'

const AFTER: Record<string, JobStatus> = {
  pause: 'paused',
  resume: 'open',
  reopen: 'open',
  close: 'closed',
  archive: 'archived',
}

/** A fake hiring API: its jobs, the calls held until `release()`, and the jobs it refuses to change. */
const server = vi.hoisted(() => ({
  jobs: [] as Job[],
  held: [] as Array<{ name: string; go: () => void }>,
  hold: new Set<string>(),
  refuse: new Set<string>(),
  /** The bulk endpoint answers without saying which jobs it moved. */
  emptyBulk: false,
  listReads: 0,
  /** Each job's team, as `GET /jobs/:id/members` gives it. */
  members: {} as Record<string, Array<{ user_id: string; role: string }>>,
  /** What each `PUT /jobs/:id/members` sent, in order. */
  saves: [] as Array<{
    id: string
    members: Array<{ userId: string; role: string }>
    revision?: number
  }>,
  /** Company invites sent, and the addresses the server refuses. */
  invites: [] as string[],
  refuseInvites: new Set<string>(),
  /** The jobs whose link was asked for. */
  linksRead: [] as string[],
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
    getJobMembers: async (id: string) => {
      await maybeHold('getJobMembers')
      return (server.members[id] ?? []).map((row) => ({ ...row }))
    },
    setJobMembers: async (
      id: string,
      members: Array<{ userId: string; role: string }>,
      revision?: number,
    ) => {
      await maybeHold('setJobMembers')
      server.saves.push({ id, members, revision })
      if (server.refuse.has(id)) throw new Error('That job cannot be changed')
      server.members[id] = members.map((row) => ({ user_id: row.userId, role: row.role }))
      const job = server.jobs.find((item) => item.id === id)!
      job.managers = [
        ...job.managers.filter((m) => m.id === job.createdBy.id),
        ...members
          .filter((row) => row.role === 'hiring_manager')
          .map((row) => PEOPLE.find((p) => p.id === row.userId)!),
      ]
      job.revision = (job.revision ?? 0) + 1
    },
    inviteTeammate: async ({ email }: { email: string }) => {
      await maybeHold('inviteTeammate')
      if (server.refuseInvites.has(email)) throw new Error('Refused')
      server.invites.push(email)
      return { email }
    },
    getShareKit: async (id: string) => {
      await maybeHold('getShareKit')
      server.linksRead.push(id)
      const status = server.jobs.find((job) => job.id === id)?.status
      // As the server does: the public id is not the job's own, and only a live job has a link.
      if (server.refuse.has(id) || (status !== 'open' && status !== 'paused'))
        throw {
          response: { data: { error: { message: 'publish the job to get its share links' } } },
        }
      return { job_url: `https://tryopenhr.com/j/public-${id}` }
    },
    bulkJobs: async (action: string, ids: string[]) => {
      await maybeHold('bulkJobs')
      if (server.emptyBulk) return { action }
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

const PEOPLE: JobManager[] = [
  { id: 'u-me', name: 'Jerry', colour: 'fuchsia' },
  { id: 'u-alice', name: 'Alice', colour: 'green' },
  { id: 'u-bob', name: 'Bob', colour: 'yellow' },
  { id: 'u-lucas', name: 'Lucas', colour: 'blue' },
]
const [ME, ALICE, BOB, LUCAS] = PEOPLE as [JobManager, JobManager, JobManager, JobManager]

beforeEach(() => {
  server.jobs = JOB_FIXTURES.map((job) => ({ ...job, revision: 1 }))
  server.held = []
  server.hold = new Set()
  server.refuse = new Set()
  server.emptyBulk = false
  server.listReads = 0
  server.members = {}
  server.saves = []
  server.invites = []
  server.refuseInvites = new Set()
  server.linksRead = []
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

  it('reports jobs the bulk answer leaves out, instead of quietly putting them back', async () => {
    const { result, statusOf } = await setup()
    server.emptyBulk = true
    act(() => void result.current.applyStatus([OPEN[0]!, OPEN[1]!], 'paused'))

    await waitFor(() => expect(result.current.toast?.kind).toBe('error'))
    expect(result.current.toast?.message).toBe('2 jobs could not be changed')
    expect(statusOf(OPEN[0]!)).toBe('open')
  })

  it('moves the rest but never publishes a draft that was ticked with them', async () => {
    server.jobs[0]!.status = 'paused'
    const paused = server.jobs[0]!.id
    const draft = JOB_FIXTURES.find((job) => job.status === 'draft')!.id
    const { result, statusOf } = await setup()
    act(() => result.current.requestStatus([paused, draft], 'open'))
    await waitFor(() =>
      expect(result.current.toast).toMatchObject({
        kind: 'error',
        message: '1 job could not be changed',
        detail: 'Drafts are published one at a time, from their Publish step.',
      }),
    )
    expect(statusOf(paused)).toBe('open')
    expect(statusOf(draft)).toBe('draft')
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

describe('asking before a status change', () => {
  // The Change status menu, the row menu and a drop on another group all go
  // through requestStatus. Figma: 7964:213181 (open jobs) and 7964:213102 (others).
  const firstWith = (status: JobStatus) => server.jobs.find((job) => job.status === status)!.id

  it('asks before an open job leaves Open, and moves nothing until confirmed', async () => {
    const { result, statusOf } = await setup()
    const onConfirmed = vi.fn()
    act(() => result.current.requestStatus([OPEN[0]!, OPEN[1]!], 'paused', onConfirmed))

    expect(result.current.dialog).toMatchObject({ type: 'status', status: 'paused' })
    expect(statusOf(OPEN[0]!)).toBe('open')
    expect(onConfirmed).not.toHaveBeenCalled()

    act(() => result.current.confirmDialog.status())
    expect(onConfirmed).toHaveBeenCalledTimes(1)
    expect(result.current.dialog).toBeNull()
    await waitFor(() => expect(statusOf(OPEN[0]!)).toBe('paused'))
    expect(statusOf(OPEN[1]!)).toBe('paused')
    await waitFor(() => expect(result.current.toast?.message).toBe('2 jobs paused'))
  })

  it('Cancel leaves the jobs where they were', async () => {
    const { result, statusOf } = await setup()
    const onConfirmed = vi.fn()
    act(() => result.current.requestStatus([OPEN[0]!], 'closed', onConfirmed))
    act(() => result.current.closeDialog())

    expect(result.current.dialog).toBeNull()
    expect(onConfirmed).not.toHaveBeenCalled()
    expect(statusOf(OPEN[0]!)).toBe('open')
    expect(server.held).toHaveLength(0)
  })

  it('changes a job that is not open at once, and keeps it selected', async () => {
    const { result, statusOf } = await setup()
    const paused = firstWith('paused')
    const onConfirmed = vi.fn()
    act(() => result.current.requestStatus([paused], 'closed', onConfirmed))

    expect(result.current.dialog).toBeNull()
    await waitFor(() => expect(statusOf(paused)).toBe('closed'))
    await waitFor(() => expect(result.current.toast?.message).toBe('Job closed'))
    expect(onConfirmed).not.toHaveBeenCalled()
  })

  it('reopens at once, without asking', async () => {
    const { result, statusOf } = await setup()
    const paused = firstWith('paused')
    const onConfirmed = vi.fn()
    act(() => result.current.requestStatus([paused], 'open', onConfirmed))

    expect(result.current.dialog).toBeNull()
    expect(onConfirmed).not.toHaveBeenCalled()
    await waitFor(() => expect(statusOf(paused)).toBe('open'))
  })

  it('a selection with an open job in it asks for all of them', async () => {
    const { result } = await setup()
    const paused = firstWith('paused')
    act(() => result.current.requestStatus([OPEN[0]!, paused], 'closed'))
    expect(result.current.dialog).toMatchObject({ jobIds: [OPEN[0]!, paused] })
  })

  it('asks only about the jobs that would change', async () => {
    const { result } = await setup()
    const paused = firstWith('paused')
    act(() => result.current.requestStatus([OPEN[0]!, paused], 'paused'))
    expect(result.current.dialog).toMatchObject({ jobIds: [OPEN[0]!] })
  })
})

describe('adding a manager from the Managed by list', () => {
  /** The first open job, made by me and managed by me and Alice; Bob reviews. */
  function teamJob() {
    const job = server.jobs.find((item) => item.id === OPEN[0])!
    job.createdBy = ME
    job.managers = [ME, ALICE]
    server.members[job.id] = [
      { user_id: ALICE.id!, role: 'hiring_manager' },
      { user_id: BOB.id!, role: 'interviewer' },
    ]
    return job.id
  }
  const managersOf = (view: Awaited<ReturnType<typeof setup>>, id: string) =>
    view.result.current.jobs.find((job) => job.id === id)?.managers.map((m) => m.name)

  it('shows them at once, and adds them to the team the server has as a hiring manager', async () => {
    const id = teamJob()
    const view = await setup()
    server.hold.add('getJobMembers')
    act(() => view.result.current.addManager(id, LUCAS))

    await waitFor(() => expect(managersOf(view, id)).toEqual(['Jerry', 'Alice', 'Lucas']))
    expect(server.saves).toHaveLength(0)
    await release()
    await waitFor(() => expect(server.saves).toHaveLength(1))
    // Bob keeps his role, and the creator is never sent.
    expect(server.saves[0]).toEqual({
      id,
      revision: 1,
      members: [
        { userId: ALICE.id, role: 'hiring_manager' },
        { userId: BOB.id, role: 'interviewer' },
        { userId: LUCAS.id, role: 'hiring_manager' },
      ],
    })
    await waitFor(() => expect(server.listReads).toBeGreaterThan(1))
    expect(managersOf(view, id)).toEqual(['Jerry', 'Alice', 'Lucas'])
  })

  it('makes someone already on the team in another role a hiring manager', async () => {
    const id = teamJob()
    const view = await setup()
    act(() => view.result.current.addManager(id, BOB))
    await waitFor(() => expect(server.saves).toHaveLength(1))
    expect(server.saves[0]!.members).toEqual([
      { userId: ALICE.id, role: 'hiring_manager' },
      { userId: BOB.id, role: 'hiring_manager' },
    ])
  })

  it('adds nobody who already manages the job, or made it', async () => {
    const id = teamJob()
    // The creator isn't shown as a manager here, so only being the creator stops them.
    server.jobs.find((item) => item.id === id)!.managers = [ALICE]
    const view = await setup()
    act(() => view.result.current.addManager(id, ALICE))
    act(() => view.result.current.addManager(id, ME))
    await act(() => new Promise((done) => setTimeout(done, 20)))
    expect(server.saves).toHaveLength(0)
    expect(managersOf(view, id)).toEqual(['Alice'])
  })

  it('two added quickly are saved one after the other, the second with the first in', async () => {
    const id = teamJob()
    const view = await setup()
    server.hold.add('setJobMembers')
    act(() => view.result.current.addManager(id, LUCAS))
    await waitFor(() => expect(server.held).toHaveLength(1))
    act(() => view.result.current.addManager(id, BOB))
    await waitFor(() => expect(managersOf(view, id)).toEqual(['Jerry', 'Alice', 'Lucas', 'Bob']))
    // The second waits for the first to be saved before it reads the team.
    expect(server.held).toHaveLength(1)
    const reads = server.listReads

    server.hold.delete('setJobMembers')
    await release()
    await waitFor(() => expect(server.saves).toHaveLength(2))
    expect(server.saves[1]!.members.map((row) => row.userId)).toEqual([ALICE.id, LUCAS.id, BOB.id])
    // The list's revision is out of date after the first, so the server is asked.
    expect(server.saves[1]!.revision).toBeUndefined()
    await waitFor(() => expect(server.listReads).toBe(reads + 1))
    await act(() => new Promise((done) => setTimeout(done, 20)))
    expect(server.listReads).toBe(reads + 1)
    expect(managersOf(view, id)).toEqual(['Jerry', 'Alice', 'Lucas', 'Bob'])
  })

  it('takes back only the one the server refuses, and says so', async () => {
    const id = teamJob()
    const view = await setup()
    server.hold.add('setJobMembers')
    server.hold.add('getJobs')
    act(() => view.result.current.addManager(id, LUCAS))
    await waitFor(() => expect(server.held).toHaveLength(1))
    server.refuse.add(id)
    await release('setJobMembers')
    await waitFor(() => expect(view.result.current.toast?.kind).toBe('error'))
    expect(managersOf(view, id)).toEqual(['Jerry', 'Alice'])
    expect(view.result.current.toast?.message).toBe('1 job could not be changed')
    server.hold.clear()
    await release()
  })

  it('unticking takes someone off at once and saves the team without them', async () => {
    const id = teamJob()
    const view = await setup()
    server.hold.add('getJobMembers')
    act(() => view.result.current.removeManager(id, ALICE))
    await waitFor(() => expect(managersOf(view, id)).toEqual(['Jerry']))
    expect(server.saves).toHaveLength(0)
    await release()
    await waitFor(() => expect(server.saves).toHaveLength(1))
    expect(server.saves[0]!.members.map((row) => row.userId)).not.toContain(ALICE.id)
  })

  it('a refused removal puts the person back where they were', async () => {
    const id = teamJob()
    const view = await setup()
    server.hold.add('setJobMembers')
    server.hold.add('getJobs')
    act(() => view.result.current.removeManager(id, ALICE))
    await waitFor(() => expect(server.held).toHaveLength(1))
    expect(managersOf(view, id)).toEqual(['Jerry'])
    server.refuse.add(id)
    await release('setJobMembers')
    await waitFor(() => expect(view.result.current.toast?.kind).toBe('error'))
    await waitFor(() => expect(managersOf(view, id)).toEqual(['Jerry', 'Alice']))
    server.hold.clear()
    await release()
  })

  it("once saved, the job's own page fetches its team again", async () => {
    const id = teamJob()
    const view = await setup()
    view.client.setQueryData(queryKeys.jobMembers(id), [])
    act(() => view.result.current.addManager(id, LUCAS))
    await waitFor(() =>
      expect(view.client.getQueryState(queryKeys.jobMembers(id))?.isInvalidated).toBe(true),
    )
  })

  it('asks the server for the new revision before the next change to the job', async () => {
    const id = teamJob()
    const view = await setup()
    server.hold.add('getJobs')
    act(() => view.result.current.addManager(id, LUCAS))
    await waitFor(() => expect(server.saves).toHaveLength(1))
    await waitFor(() =>
      expect(
        view.client.getQueryData<Job[]>(queryKeys.jobList({}))!.find((job) => job.id === id)
          ?.revision,
      ).toBeUndefined(),
    )
    await release()
  })
})

describe('inviting from the Managed by list', () => {
  const DIRECTORY = PEOPLE.map((person) => ({
    ...person,
    email: `${person.name.toLowerCase()}@example.test`,
  }))
  function invitedJob() {
    const job = server.jobs.find((item) => item.id === OPEN[0])!
    job.createdBy = ME
    server.members[job.id] = [
      { user_id: ALICE.id!, role: 'hiring_manager' },
      { user_id: BOB.id!, role: 'interviewer' },
    ]
    return job.id
  }

  it('puts workspace people on the job at the level, and sends the rest an invite', async () => {
    const id = invitedJob()
    const { result } = await setup()
    act(() => result.current.openInvite([id]))
    await act(() =>
      result.current.sendInvite(['lucas@example.test', 'new@example.test'], 'view', DIRECTORY),
    )
    expect(server.invites).toEqual(['new@example.test'])
    // The rest of the team keep their roles.
    expect(server.saves[0]!.members).toEqual([
      { userId: ALICE.id, role: 'hiring_manager' },
      { userId: BOB.id, role: 'interviewer' },
      { userId: LUCAS.id, role: 'viewer' },
    ])
    expect(result.current.inviting).toBe(false)
    expect(result.current.toast).toMatchObject({ kind: 'done', message: 'Invite sent' })
  })

  it('never sends the creator to the API, and says they have access', async () => {
    const id = invitedJob()
    const { result } = await setup()
    act(() => result.current.openInvite([id]))
    await act(() => result.current.sendInvite(['jerry@example.test'], 'view', DIRECTORY))
    expect(server.saves).toHaveLength(0)
    expect(result.current.toast?.message).toBe('Jerry already has access')
  })

  it('stays open when nothing was sent, to try again', async () => {
    const id = invitedJob()
    server.refuseInvites.add('new@example.test')
    const { result } = await setup()
    act(() => result.current.openInvite([id]))
    await act(() => result.current.sendInvite(['new@example.test'], 'view', DIRECTORY))
    expect(result.current.inviting).toBe(true)
    expect(result.current.sendingInvite).toBe(false)
    expect(result.current.toast).toMatchObject({ kind: 'error', message: 'Invite not sent' })
  })

  it('when only some were sent, closes and names who was not', async () => {
    const id = invitedJob()
    server.refuseInvites.add('b@example.test')
    const { result } = await setup()
    act(() => result.current.openInvite([id]))
    await act(() =>
      result.current.sendInvite(['a@example.test', 'b@example.test'], 'view', DIRECTORY),
    )
    expect(server.invites).toEqual(['a@example.test'])
    expect(result.current.inviting).toBe(false)
    expect(result.current.toast).toMatchObject({
      kind: 'error',
      message: 'Not sent to b@example.test',
    })
  })
})

describe('copying links', () => {
  const DRAFT = JOB_FIXTURES.find((job) => job.status === 'draft')!.id
  const link = (id: string) => `https://tryopenhr.com/j/public-${id}`
  let clipboard = ''
  let refuseWrite = false
  const writeText = async (text: string) => {
    if (refuseWrite) throw new Error('Not allowed')
    clipboard = text
  }

  beforeEach(() => {
    clipboard = 'before'
    refuseWrite = false
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('copies the link the API gives, not one made from the job’s id', async () => {
    const { result } = await setup()
    await act(() => result.current.copyLinks([OPEN[0]!]))
    expect(clipboard).toBe(link(OPEN[0]!))
    expect(result.current.toast).toMatchObject({
      kind: 'undoable',
      message: 'Link copied to your clipboard',
    })
  })

  it('copies a paused job’s link too', async () => {
    server.jobs[0]!.status = 'paused'
    const { result } = await setup()
    await act(() => result.current.copyLinks([server.jobs[0]!.id]))
    expect(clipboard).toBe(link(server.jobs[0]!.id))
  })

  it('says so when a job has no link, and leaves the clipboard alone', async () => {
    const { result } = await setup()
    await act(() => result.current.copyLinks([DRAFT]))
    expect(clipboard).toBe('before')
    expect(server.linksRead).toEqual([])
    expect(result.current.toast).toMatchObject({
      kind: 'info',
      message: 'This job has no link',
      detail: 'Only open and paused jobs have a link to share.',
    })
  })

  it('copies several, one per line, and counts those left out', async () => {
    const { result } = await setup()
    await act(() => result.current.copyLinks([OPEN[0]!, DRAFT, OPEN[1]!]))
    expect(clipboard.split('\n').sort()).toEqual([link(OPEN[0]!), link(OPEN[1]!)].sort())
    expect(result.current.toast?.message).toBe(
      '2 links copied to your clipboard. 1 job has no link',
    )
  })

  it('leaves out a job the server refuses, and copies the rest', async () => {
    server.refuse.add(OPEN[0]!)
    const { result } = await setup()
    await act(() => result.current.copyLinks([OPEN[0]!, OPEN[1]!]))
    expect(clipboard).toBe(link(OPEN[1]!))
    expect(result.current.toast?.message).toBe('Link copied to your clipboard. 1 failed, try again')
  })

  it('gives the server’s reason when no link could be read', async () => {
    server.refuse.add(OPEN[0]!)
    const { result } = await setup()
    await act(() => result.current.copyLinks([OPEN[0]!]))
    expect(clipboard).toBe('before')
    expect(result.current.toast).toMatchObject({
      kind: 'error',
      message: 'Could not copy the link',
      detail: 'Publish the job to get its share links',
    })
  })

  it('says so when the browser refuses the copy', async () => {
    refuseWrite = true
    const { result } = await setup()
    await act(() => result.current.copyLinks([OPEN[0]!]))
    expect(result.current.toast).toMatchObject({
      kind: 'error',
      message: 'Could not copy the link',
    })
  })

  it('says so when the browser refuses a copy started during the click', async () => {
    vi.stubGlobal('ClipboardItem', class {})
    const write = async () => {
      throw new Error('Not allowed')
    }
    Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true })
    const { result } = await setup()
    await act(() => result.current.copyLinks([OPEN[0]!, OPEN[1]!]))
    expect(result.current.toast).toMatchObject({
      kind: 'error',
      message: 'Could not copy the links',
    })
  })

  it('starts the copy during the click, before the link arrives, as Safari needs', async () => {
    const write = vi.fn(async ([item]: Array<{ parts: Record<string, Promise<Blob>> }>) => {
      clipboard = await (await item!.parts['text/plain']!).text()
    })
    vi.stubGlobal(
      'ClipboardItem',
      class {
        constructor(readonly parts: Record<string, Promise<Blob>>) {}
      },
    )
    Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true })
    server.hold.add('getShareKit')
    const { result } = await setup()
    let copied: Promise<void> | undefined
    act(() => {
      copied = result.current.copyLinks([OPEN[0]!])
    })
    expect(write).toHaveBeenCalledOnce()
    expect(clipboard).toBe('before')
    await release('getShareKit')
    await act(() => copied!)
    expect(clipboard).toBe(link(OPEN[0]!))
  })
})

describe('back from a contract', () => {
  it('says what was done there, and undoes it', async () => {
    const undo = vi.fn(async () => {})
    leaveNote({ jobId: 'job1', stageId: 'offer', message: 'Draft discarded', undo })
    const client = new QueryClient()
    const { result } = renderHook(() => useJobsController(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })
    await waitFor(() => expect(result.current.toast?.message).toBe('Draft discarded'))
    await act(async () => result.current.toast?.onUndo?.())
    expect(undo).toHaveBeenCalledOnce()
  })
})
