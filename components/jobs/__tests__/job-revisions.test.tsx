import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import FormRoute from '@/app/dashboard/jobs/new/application/page'
import DetailsRoute from '@/app/dashboard/jobs/new/page'
import PublishRoute from '@/app/dashboard/jobs/new/publish/page'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'

import { refuseJobWrite } from '../../../scripts/mock-api/revisions.mjs'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'
import type { ReactElement } from 'react'

/** Jobs saved through the pages, against a server that keeps a revision as the real one does. */

/** A new job for each test: on a real server a job's revision never goes back. */
let JOB = ''
let count = 0
const nav = vi.hoisted(() => ({ push: vi.fn(), search: '' }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/new',
  useSearchParams: () => new URLSearchParams(nav.search),
}))

type Job = { id: string; revision: number; title: string } & Record<string, unknown>
let job: Job
let gates: { id: string; requirement: string; confirmed?: boolean }[]
/** Answers a request in place of the server, or lets it through with undefined. */
let before: (request: FakeRequest) => Response | undefined
let writes: string[]
/** Holds the answer to a gate back until a test lets it through. */
let gateArrives: Promise<void>

const down = () => json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Try again' } }, 503)

beforeEach(() => {
  JOB = `22222222-2222-4222-8222-${String((count += 1)).padStart(12, '0')}`
  nav.push.mockClear()
  nav.search = `job=${JOB}`
  job = { id: JOB, title: 'Designer', department_name: 'Design', status: 'draft', revision: 3 }
  job.lawful_basis = 'consent'
  gates = ['One', 'Two'].map((requirement) => ({ id: requirement, requirement }))
  before = () => undefined
  writes = []
  gateArrives = Promise.resolve()
  fakeFetch(async (request) => {
    const { method, url } = request
    const instead = before(request)
    if (instead) return instead
    const refused = refuseJobWrite(method.toUpperCase(), url, request.headers.get('If-Match'), [
      job,
    ])
    if (method !== 'get') {
      writes.push(`${method} ${url.replace(`/jobs/${JOB}`, '')} ${refused ? refused.status : 'ok'}`)
    }
    if (refused) {
      const { status, ...error } = refused
      if (url.includes('/compliance/')) await gateArrives
      return json({ error }, status)
    }
    if (method === 'get' && url === `/jobs/${JOB}`) return json({ data: { ...job } })
    if (method === 'get' && url.endsWith('/compliance')) return json({ data: gates })
    if (method === 'get' && url.endsWith('/application-form'))
      return json({ data: { questions: [], declarations: [] } })
    if (method === 'post' && url === '/jobs') {
      job = { ...job, ...sentJson<object>(request), revision: 1 }
      return json({ data: job })
    }
    if (method !== 'get') {
      job = { ...job, revision: job.revision + 1 }
      if (url.endsWith('/application-form')) return json({ data: { job_revision: job.revision } })
      const gate = gates.find((item) => url.endsWith(`/compliance/${item.id}`))
      if (gate) {
        // The server's answer to a gate carries no revision.
        gates = gates.map((item) => (item === gate ? { ...item, confirmed: true } : item))
        const saved = gates
        await gateArrives
        return json({ data: saved })
      }
      job = { ...job, ...sentJson<object>(request) }
      return json({ data: job })
    }
    if (/\/jobs\/[^/]+\/publish-check/.test(url)) return json({ data: { gates } })
    if (/departments|templates|people|timezones|skills|members/.test(url)) return json({ data: [] })
    return json({ data: {} })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function show(page: ReactElement): void {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>)
}

/** Fails the first request that matches, once. */
function failOnce(matches: (request: FakeRequest) => boolean): void {
  let failed = false
  before = (request) => {
    if (failed || !matches(request)) return undefined
    failed = true
    return down()
  }
}
const press = (name: string) => fireEvent.click(screen.getAllByRole('button', { name })[0]!)

describe('job details, when "Save & continue" half fails', () => {
  it('a draft can be saved again, with what was typed since', async () => {
    failOnce(({ method, url }) => method === 'put' && url.endsWith('/details'))
    show(<DetailsRoute />)
    fireEvent.change(await screen.findByDisplayValue('Designer'), { target: { value: 'Lead' } })
    press('Save & continue')
    await waitFor(() => expect(writes).toEqual(['patch  ok']))
    expect(await screen.findByText('Try again')).toBeTruthy()

    fireEvent.change(screen.getByDisplayValue('Lead'), { target: { value: 'Lead designer' } })
    press('Save & continue')
    await waitFor(() => expect(nav.push).toHaveBeenCalled())
    expect(writes).toEqual(['patch  ok', 'patch  ok', 'put /details ok'])
    expect(job.title).toBe('Lead designer')
  })

  it('still refuses to overwrite a change someone else made in between', async () => {
    failOnce(({ method, url }) => method === 'put' && url.endsWith('/details'))
    show(<DetailsRoute />)
    fireEvent.change(await screen.findByDisplayValue('Designer'), { target: { value: 'Lead' } })
    press('Save & continue')
    await waitFor(() => expect(writes).toEqual(['patch  ok']))
    await screen.findByText('Try again')

    job = { ...job, title: 'Theirs', revision: job.revision + 1 }
    press('Save & continue')
    await waitFor(() => expect(writes).toEqual(['patch  ok', 'patch  409']))
    expect(job.title).toBe('Theirs')
    expect(nav.push).not.toHaveBeenCalled()
  })
})

it('the application form can be saved again when reading the job after a save failed', async () => {
  nav.search = `job=${JOB}`
  show(<FormRoute />)
  const save = async (times: number) => {
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /save as draft/i })[0]).toBeEnabled(),
    )
    fireEvent.click(screen.getAllByRole('button', { name: /save as draft/i })[0]!)
    await waitFor(() => expect(nav.push).toHaveBeenCalledTimes(times))
  }
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: /save as draft/i })[0]).toBeEnabled(),
  )
  before = ({ method, url }) => (method === 'get' && url === `/jobs/${JOB}` ? down() : undefined)
  await save(1)
  await save(2)
  expect(writes).toEqual(['put /application-form ok', 'put /application-form ok'])
})

describe('compliance gates', () => {
  const tick = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name }))

  const box = (name: string) => screen.getByRole('checkbox', { name })
  function holdGate(): () => void {
    let arrive = () => {}
    gateArrives = new Promise((resolve) => (arrive = resolve))
    return arrive
  }
  const reworded = () => {
    job = { ...job, revision: job.revision + 1 }
    gates = gates.map((gate) => ({ ...gate, requirement: `${gate.id} (new wording)` }))
  }

  it('the others wait while one is saved, then can be ticked', async () => {
    show(<PublishRoute />)
    await screen.findByRole('checkbox', { name: 'One' })
    const arrive = holdGate()
    tick('One')
    await waitFor(() => expect(box('Two')).toBeDisabled())
    arrive()
    await waitFor(() => expect(box('Two')).toBeEnabled())
    expect(box('One')).toBeChecked()
    tick('Two')
    await waitFor(() => expect(box('Two')).toBeChecked())
    expect(writes).toEqual(['put /compliance/One ok', 'put /compliance/Two ok'])
  })

  it.each([
    ['before the first is saved', 'before'],
    ['just after it', 'after'],
  ])('a second tick never confirms wording that changed %s', async (_, when) => {
    show(<PublishRoute />)
    await screen.findByRole('checkbox', { name: 'One' })
    if (when === 'before') reworded()
    else
      before = ({ method, url }) => {
        // The first read after the save: someone changed the job in between.
        if (method === 'get' && url === `/jobs/${JOB}` && writes.length === 1) {
          before = () => undefined
          reworded()
        }
        return undefined
      }
    const arrive = holdGate()
    tick('One')
    await waitFor(() => expect(box('Two')).toBeDisabled())
    // A real click, which a waiting box doesn't take (fireEvent's gets through).
    act(() => box('Two').click())
    arrive()
    await screen.findByRole('checkbox', { name: 'Two (new wording)' })
    await waitFor(() => expect(box('Two (new wording)')).toBeEnabled())
    expect(writes).toHaveLength(1)
    expect(gates[1]!.confirmed).toBeFalsy()
  })

  it('old wording left by a reload that failed can’t be confirmed on the new revision', async () => {
    show(<PublishRoute />)
    await screen.findByRole('checkbox', { name: 'One' })
    reworded()
    before = ({ method, url }) =>
      method === 'get' && url.endsWith('/compliance') ? down() : undefined
    tick('One')
    await waitFor(() => expect(writes).toEqual(['put /compliance/One 409']))
    await waitFor(() => expect(box('One')).toBeEnabled())
    before = () => undefined
    tick('One')
    await screen.findByRole('checkbox', { name: 'One (new wording)' })
    expect(writes).toEqual(['put /compliance/One 409', 'put /compliance/One 409'])
  })

  it('one refused because the job changed shows the job as it is now, and can be ticked again', async () => {
    show(<PublishRoute />)
    await screen.findByRole('checkbox', { name: 'One' })
    job = { ...job, revision: 9 }
    gates = gates.map((gate) => ({ ...gate, requirement: `${gate.requirement} (new wording)` }))
    tick('One')
    await screen.findByRole('checkbox', { name: 'One (new wording)' })
    expect(gates[0]!.confirmed).toBeFalsy()
    await waitFor(() => expect(box('One (new wording)')).toBeEnabled())
    tick('One (new wording)')
    await waitFor(() => expect(gates[0]!.confirmed).toBe(true))
    expect(writes).toEqual(['put /compliance/One 409', 'put /compliance/One ok'])
  })
})

it('a new job whose first save fails is created once', async () => {
  nav.search = ''
  show(<DetailsRoute />)
  // A new job can be saved as a draft with only a title.
  fireEvent.change(await screen.findByPlaceholderText('e.g. Product designer'), {
    target: { value: 'Chef' },
  })
  failOnce(({ method, url }) => method === 'post' && url === '/jobs')
  press('Save as draft')
  await screen.findByText('Try again')
  press('Save as draft')
  await waitFor(() => expect(nav.push).toHaveBeenCalledTimes(1))
  expect(writes).toEqual(['post /jobs ok'])
})
