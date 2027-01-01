// The Candidates page against the mock server's own rules (scripts/mock-api/candidates.mjs),
// which follow the real ones: one row per person, on one application.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CandidatesRoute from '@/app/dashboard/candidates/page'
import { PeopleTable } from '@/components/candidates/people-table'
import {
  toCandidatePage,
  toPersonApplication,
  type ApiCandidatePage,
  type ApiPersonApplication,
} from '@/lib/candidates/api'
import { keepListPosition } from '@/lib/candidates/list-position'
import { candidateListParams } from '@/lib/candidates/view'
import { requests } from '@/lib/requests'
import { candidatePage, otherApplications } from '@/scripts/mock-api/candidates.mjs'

import type { StageKind, Tag } from '@/lib/applications/pipeline'

// The profile itself is tested in list-walk.test.tsx.
vi.mock('@/components/applications/applications-view', () => ({
  ApplicationsView: ({ jobId, openAppId }: { jobId: string; openAppId?: string | null }) =>
    openAppId ? <div role="dialog" aria-label={`${openAppId} for ${jobId}`} /> : null,
}))
const listeners = new Set<() => void>()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (notify) => {
          listeners.add(notify)
          return () => listeners.delete(notify)
        },
        () => window.location.search,
      ),
    ),
}))

const STAGES = (
  [
    ['applied', 'Applied'],
    ['shortlisted', 'Shortlisted'],
    ['interview', 'Interview'],
    ['offer', 'Offer'],
    ['hired', 'Hired'],
    ['disqualified', 'Disqualified'],
  ] as Array<[string, string]>
).map(([key, name]) => ({ id: key, key, name }))
const JOBS = [
  { id: 'research', title: 'UX Researcher' },
  { id: 'design', title: 'Product Designer' },
  { id: 'data', title: 'Data Analyst' },
]
const status: Record<string, string> = { hired: 'hired', disqualified: 'rejected' }
const app = (
  id: string,
  name: string,
  stage: string,
  days: number,
  { source = 'direct', withdrawn = false, country = '', opened = true, tags = [] as string[] } = {},
) => ({
  id,
  name,
  email: `${name.split(' ')[0]?.toLowerCase()}@example.test`,
  source,
  country,
  opened,
  followed: false,
  tag_ids: tags,
  stage_id: stage,
  status: withdrawn ? 'withdrawn' : (status[stage] ?? 'in_review'),
  submitted_at: new Date(Date.now() - days * 86_400_000).toISOString(),
})
type App = ReturnType<typeof app>

let applications: Record<string, App[]>
const everyone = (): Record<string, App[]> => ({
  research: [
    app('priya-r', 'Priya Shah', 'applied', 1, { source: 'linkedin', country: 'GB' }),
    app('omar-r', 'Omar Aziz', 'hired', 12),
    app('lena-r', 'Lena Vogt', 'disqualified', 3),
  ],
  design: [
    app('priya-d', 'Priya Shah', 'interview', 5),
    app('omar-d', 'Omar Aziz', 'disqualified', 2),
    app('bea-d', 'Bea Lund', 'disqualified', 4),
  ],
  data: [
    app('priya-x', 'Priya Shah', 'disqualified', 0),
    app('lena-x', 'Lena Vogt', 'offer', 9),
    app('tom-x', 'Tom Reid', 'applied', 6, { withdrawn: true }),
  ],
})

/** Takes a moment, as the network does: the page reads the list again once a save is over. */
const answer = <T,>(value: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), 5))

beforeEach(() => {
  applications = everyone()
  const replace = window.history.replaceState.bind(window.history)
  vi.spyOn(window.history, 'replaceState').mockImplementation((...args) => {
    replace(...args)
    listeners.forEach((notify) => notify())
  })
  const push = window.history.pushState.bind(window.history)
  vi.spyOn(window.history, 'pushState').mockImplementation((...args) => {
    push(...args)
    listeners.forEach((notify) => notify())
  })
  vi.spyOn(requests, 'getCandidates').mockImplementation((view, cursor, starred) =>
    Promise.resolve(
      toCandidatePage(
        candidatePage(
          { jobs: JOBS, stages: STAGES, applications },
          candidateListParams(view, new Date(), cursor, starred),
        ) as ApiCandidatePage,
      ),
    ),
  )
  vi.spyOn(requests, 'getHiringMe').mockResolvedValue({ user_id: 'u1' })
  vi.spyOn(requests, 'getTags').mockResolvedValue([
    { id: 'urgent', name: 'Urgent', color: 'red' },
  ] as Tag[])
  // Each job has stages of its own, and "Phone call" is only one job's.
  vi.spyOn(requests, 'getStages').mockImplementation((jobId) =>
    Promise.resolve([
      ...STAGES.map(({ key, name }, position) => ({
        id: `${jobId}:${key}`,
        key,
        name,
        kind: key as StageKind,
        position,
        count: 0,
        final: key === 'hired' || key === 'disqualified',
      })),
      ...(jobId === 'data'
        ? [
            {
              id: 'data:call',
              key: 'call',
              name: 'Phone call',
              kind: 'custom' as StageKind,
              position: 9,
              count: 0,
              final: false,
            },
          ]
        : []),
    ]),
  )
  vi.spyOn(requests, 'bulkMoveStage').mockImplementation((jobId, { application_ids, stage_id }) => {
    const to = stage_id.replace(`${jobId}:`, '')
    return answer(
      application_ids.map((applicationId) => {
        const moving = applications[jobId]?.find((one) => one.id === applicationId)
        if (moving) Object.assign(moving, { stage_id: to, status: status[to] ?? 'in_review' })
        return { applicationId, ok: moving !== undefined, reason: undefined }
      }),
    ) as never
  })
  vi.spyOn(requests, 'followApplication').mockImplementation((jobId, appId, follow) => {
    const one = applications[jobId]?.find(({ id }) => id === appId)
    if (one) one.followed = follow
    return answer(undefined) as never
  })
  vi.spyOn(requests, 'getOtherApplications').mockImplementation((jobId, appId) => {
    const shown = applications[jobId]?.find((one) => one.id === appId)
    const found = otherApplications({ jobs: JOBS, stages: STAGES, applications }, shown)
    return Promise.resolve((found as ApiPersonApplication[]).map(toPersonApplication))
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.sessionStorage.clear()
  window.history.pushState(null, '', '/')
})

const open = async (query = ''): Promise<void> => {
  window.history.pushState(null, '', `/dashboard/candidates${query}`)
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CandidatesRoute />
    </QueryClientProvider>,
  )
  await waitFor(() => expect(screen.queryByLabelText('Loading candidates')).toBeNull())
}
/** Each row as "Name | Job | Stage | Applied | Location", without its ··· button. */
const rows = (): string[] =>
  screen
    .queryAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .slice(0, 5)
        .map((cell) => {
          const copy = cell.cloneNode(true) as HTMLElement
          copy.querySelectorAll('.sr-only').forEach((node) => node.remove())
          return copy.textContent
        })
        .join(' | '),
    )
const tab = (name: RegExp): HTMLElement => screen.getByRole('tab', { name })
const option = (name: string | RegExp): HTMLElement => screen.getByRole('option', { name })
const filterBy = (field: string, value: string): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
  // With something picked the row also reads its count.
  fireEvent.click(option(new RegExp(`^${field}`)))
  fireEvent.click(within(screen.getByRole('listbox', { name: field })).getByText(value))
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
}
const search = (text: string): void =>
  void fireEvent.change(screen.getByRole('textbox', { name: 'Search by name or email' }), {
    target: { value: text },
  })

describe('the tabs', () => {
  it('opens on In progress, with each person once', async () => {
    await open()
    expect(tab(/In progress/).getAttribute('aria-selected')).toBe('true')
    // Lena is disqualified from one job and still in another: In progress only.
    expect(rows()).toEqual([
      'Priya Shah | UX Researcher+2 | Applied | Yesterday | United Kingdom',
      'Lena Vogt | Data Analyst+1 | Offer | 9 days ago | —',
    ])
  })

  it('shows the country of the application in the row', async () => {
    await open()
    expect(screen.getByRole('columnheader', { name: 'Location' })).toBeTruthy()
    const priya = screen.getByRole('link', { name: 'Priya Shah' }).closest('[role=row]')
    expect(within(priya as HTMLElement).getByText('United Kingdom')).toBeTruthy()
  })

  it('names the other jobs on "+2"', async () => {
    await open()
    const more = screen.getByRole('button', { name: '2 other applications from Priya Shah' })
    fireEvent.pointerEnter(more.parentElement as HTMLElement)
    const lines = [...document.querySelectorAll('[data-hover-tooltip] .block')]
    expect(lines.map((line) => line.textContent)).toEqual(['Data Analyst', 'Product Designer'])
  })

  it('lists the other jobs one to a line, and counts those past the fifth', async () => {
    const row = { name: 'Priya Shah', email: 'p@example.test', job_id: 'x', job_title: 'Chef' }
    const jobs = (count: number) => Array.from({ length: count }, (_, i) => `Job ${i + 1}`)
    const tip = (count: number): Array<string | null> => {
      const [person] = toCandidatePage({
        items: [
          {
            ...row,
            application_id: 'x',
            stage: 'Applied',
            stage_kind: 'applied',
            submitted_at: '',
            other_applications: count,
            other_jobs: jobs(count),
          },
        ],
        matches_in_other_tabs: false,
      }).items
      const { unmount } = render(
        <QueryClientProvider client={new QueryClient()}>
          <PeopleTable
            rows={person ? [person] : []}
            hrefFor={() => '/'}
            onOpen={() => undefined}
            onMenu={() => undefined}
            checked={new Set()}
            starred={new Set()}
            onCheck={() => undefined}
            onCheckAll={() => undefined}
          />
        </QueryClientProvider>,
      )
      fireEvent.pointerEnter(screen.getByText(`+${count}`).parentElement as HTMLElement)
      const lines = [...document.querySelectorAll('[data-hover-tooltip] .block')]
      unmount()
      return lines.map((line) => line.textContent)
    }
    expect(tip(2)).toEqual(jobs(2))
    expect(tip(6)).toEqual(jobs(6))
    expect(tip(9)).toEqual([...jobs(5), 'and 4 more'])
  })

  it('counts people, and keeps the counts while searching', async () => {
    await open()
    const counts = (): Array<string | null> =>
      screen.getAllByRole('tab').map((item) => item.textContent)
    expect(counts()).toEqual(['In progress·2', 'Interview·1', 'Hired·1', 'Disqualified·2', 'All·5'])
    search('priya')
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(counts()).toEqual(['In progress·2', 'Interview·1', 'Hired·1', 'Disqualified·2', 'All·5'])
  })

  it('lists those in an interview stage, on that application', async () => {
    await open('?tab=interview')
    expect(rows()).toEqual(['Priya Shah | Product Designer+2 | Interview | 5 days ago | —'])
  })

  it('shows the hired application, not a newer one', async () => {
    await open('?tab=hired')
    expect(rows()).toEqual(['Omar Aziz | UX Researcher+1 | Hired | 12 days ago | —'])
  })

  it('puts the withdrawn with the disqualified', async () => {
    await open('?tab=disqualified')
    expect(rows()).toEqual([
      'Bea Lund | Product Designer | Disqualified | 4 days ago | —',
      'Tom Reid | Data Analyst | Withdrawn | 6 days ago | —',
    ])
  })

  it('clears Stage and keeps the rest on another tab', async () => {
    await open('?stage=Interview&source=direct&sort=name')
    fireEvent.click(tab(/All/))
    expect(window.location.search).toBe('?tab=all&source=direct&sort=name')
    await waitFor(() => expect(rows()).toHaveLength(5))
  })
})

describe('search, filters and sort', () => {
  it('shows the application that matches the filter', async () => {
    await open()
    filterBy('Job', 'Product Designer')
    await waitFor(() =>
      expect(rows()).toEqual(['Priya Shah | Product Designer+2 | Interview | 5 days ago | —']),
    )
  })

  it('needs every filter to match the same application', async () => {
    // Priya came through LinkedIn, and is in Interview, but not in one application.
    await open('?source=linkedin&stage=Interview')
    expect(rows()).toEqual([])
    expect(screen.getByText('No candidates found')).toBeTruthy()
  })

  it('offers the active stages on In progress, all on All and none elsewhere', async () => {
    await open()
    const stages = (): Array<string | null> => {
      fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
      fireEvent.click(option('Stage'))
      return within(screen.getByRole('listbox', { name: 'Stage' }))
        .getAllByRole('option')
        .map((item) => item.textContent)
    }
    expect(stages()).toEqual(['Applied', 'Interview', 'Offer'])
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    fireEvent.click(tab(/All/))
    await waitFor(() => expect(rows()).toHaveLength(5))
    expect(stages()).toContain('Withdrawn')
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    fireEvent.click(tab(/Hired/))
    await waitFor(() => expect(rows()).toHaveLength(1))
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    expect(screen.queryByRole('option', { name: 'Stage' })).toBeNull()
  })

  it('shows filters as chips, removed one by one or all at once', async () => {
    await open('?job=design&job=data&source=direct&applied=7d')
    const chip = (name: string): HTMLElement => screen.getByRole('group', { name })
    expect(chip('Job filter').textContent).toContain('Data Analyst and 1 other')
    expect(chip('Applied date filter').textContent).toContain('Last 7 days')
    fireEvent.click(screen.getByRole('button', { name: 'Remove Job filter' }))
    expect(window.location.search).toBe('?source=direct&applied=7d')
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(window.location.search).toBe('')
  })

  it('picks one date range, and takes it off again', async () => {
    await open()
    filterBy('Applied date', 'Last 7 days')
    await waitFor(() => expect(window.location.search).toBe('?applied=7d'))
    filterBy('Applied date', 'Today')
    expect(window.location.search).toBe('?applied=today')
    filterBy('Applied date', 'Today')
    expect(window.location.search).toBe('')
  })

  it('sorts by the application shown, or by name', async () => {
    await open('?tab=all')
    const names = (): string[] => rows().map((row) => row.split(' ')[0] ?? '')
    expect(names()).toEqual(['Priya', 'Bea', 'Tom', 'Lena', 'Omar'])
    fireEvent.click(screen.getByRole('button', { name: 'Sort' }))
    fireEvent.click(option('Name A–Z'))
    await waitFor(() => expect(names()).toEqual(['Bea', 'Lena', 'Omar', 'Priya', 'Tom']))
    expect(window.location.search).toBe('?tab=all&sort=name')
  })
})

describe('an empty list', () => {
  it('says so when nobody has applied', async () => {
    applications = {}
    await open()
    expect(screen.getByText('No candidates yet')).toBeTruthy()
    expect(screen.getByText('Candidates appear here when they apply to a job.')).toBeTruthy()
  })

  it('names the empty tab, with no button', async () => {
    applications = { data: everyone().data?.slice(0, 1) ?? [] }
    await open()
    expect(within(screen.getByRole('status')).queryByRole('button')).toBeNull()
    expect(screen.getByText('No candidates in progress')).toBeTruthy()
  })

  it('offers the All tab when the match is there', async () => {
    await open('?q=omar')
    expect(screen.getByText('There are matches in other tabs.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Search all candidates' }))
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(window.location.search).toBe('?tab=all&q=omar')
  })

  it('clears the search and filters when nothing matches anywhere', async () => {
    await open('?q=zzz&source=direct')
    expect(screen.getByText('Try another name or clear your filters.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }))
    await waitFor(() => expect(rows()).toHaveLength(2))
    expect(window.location.search).toBe('')
    const box = screen.getByRole<HTMLInputElement>('textbox', { name: 'Search by name or email' })
    expect(box.value).toBe('')
  })
})

describe('opening someone', () => {
  it('opens the application shown over the list, by the row or by the name', async () => {
    await open('?job=design')
    const link = screen.getByRole('link', { name: 'Priya Shah' })
    const href = '/dashboard/candidates?job=design&candidate=priya-d&for=design'
    expect(link.getAttribute('href')).toBe(href)
    fireEvent.click(screen.getByText('Interview', { selector: '[role=cell] *' }))
    expect(screen.getByRole('dialog', { name: 'priya-d for design' })).toBeTruthy()
    expect(window.location.href).toContain(href)
    // The list is still there.
    expect(rows()).toHaveLength(1)
    act(() => window.history.replaceState(null, '', '/dashboard/candidates?job=design'))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(link)
    expect(screen.getByRole('dialog', { name: 'priya-d for design' })).toBeTruthy()
  })

  it('opens any of their applications from "+2", open ones first', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: '2 other applications from Priya Shah' }))
    await screen.findByText('Applied for 3 jobs')
    // The row's own click opens the application it shows.
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getAllByRole('option').map((item) => item.textContent)).toEqual([
      'UX ResearcherApplied',
      'Product DesignerInterview',
      'Data AnalystDisqualified',
    ])
    fireEvent.click(option(/Product Designer/))
    expect(screen.getByRole('dialog', { name: 'priya-d for design' })).toBeTruthy()
    // Which row it belongs to, for the arrows.
    expect(window.location.search).toContain('at=priya-r')
    expect(screen.queryByRole('listbox', { name: 'Applications' })).toBeNull()
  })

  it('asks again when the other applications cannot be loaded', async () => {
    const ask = vi.spyOn(requests, 'getOtherApplications').mockRejectedValue(new Error('down'))
    await open()
    fireEvent.click(screen.getByRole('button', { name: '1 other application from Lena Vogt' }))
    fireEvent.click(await screen.findByText(/Couldn.t load the others/))
    await waitFor(() => expect(ask).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('comes back to the same place, loading as many people as before', async () => {
    applications = {
      data: Array.from({ length: 60 }, (_, i) => app(`p${i}`, `P${i} Test`, 'applied', i)),
    }
    keepListPosition({ query: '', top: 1300, rows: 50 })
    await open()
    await waitFor(() => expect(rows()).toHaveLength(50))
    const scroller = screen.getByRole('table').parentElement
    await waitFor(() => expect(scroller?.scrollTop).toBe(1300))
  })

  it('remembers the place on the way to a contract, and forgets it elsewhere', async () => {
    await open()
    const scroller = screen.getByRole('table').parentElement as HTMLElement
    scroller.scrollTop = 40
    fireEvent.scroll(scroller)
    window.history.pushState(null, '', '/dashboard/jobs/design/applications/priya-d/contract')
    cleanup()
    const kept = (): string | null => window.sessionStorage.getItem('openhr.candidates-position')
    expect(kept()).toBe('{"query":"","top":40,"rows":2}')
    await open()
    window.history.pushState(null, '', '/dashboard/jobs')
    cleanup()
    expect(kept()).toBeNull()
  })
})

it('empties the search box when the page is opened again from the sidebar', async () => {
  await open('?q=priya')
  act(() => window.history.replaceState(null, '', '/dashboard/candidates'))
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Search by name or email' }).value,
    ).toBe(''),
  )
})

it('says when the list cannot be loaded', async () => {
  vi.spyOn(requests, 'getCandidates').mockRejectedValue(new Error('down'))
  await open()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.getByRole('button', { name: /again|retry/i })).toBeTruthy()
})

const pick = (name: string): HTMLElement => screen.getByRole('checkbox', { name: `Select ${name}` })
const picked = (): string[] =>
  screen
    .getAllByRole<HTMLInputElement>('checkbox', { name: /^Select (?!all)/ })
    .filter((box) => box.checked)
    .map((box) => box.getAttribute('aria-label')?.replace('Select ', '') ?? '')
const bar = () => screen.queryByRole('region', { name: 'Selected candidates' })
const press = (name: string | RegExp): void =>
  void fireEvent.click(within(bar() as HTMLElement).getByRole('button', { name }))
const stageOf = (jobId: string, id: string) =>
  applications[jobId]?.find((one) => one.id === id)?.stage_id

describe('ticking people', () => {
  afterEach(() => window.localStorage.clear())

  it('ticks one, a run with Shift, and everyone from the header', async () => {
    await open('?tab=all')
    const names = rows().map((row) => row.split(' | ')[0] ?? '')
    expect(bar()).toBeNull()
    fireEvent.click(pick(names[0]!))
    expect(within(bar()!).getByText('1 selected')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('row')[3]!, { shiftKey: true })
    expect(picked()).toEqual(names.slice(0, 3))
    fireEvent.click(screen.getAllByRole('row')[2]!, { metaKey: true })
    expect(picked()).toEqual([names[0], names[2]])
    // Neither opened a profile.
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all candidates' }))
    expect(picked()).toEqual(names)
    press('Clear selection')
    expect(bar()).toBeNull()
  })

  it('keeps them ticked while the list is searched', async () => {
    await open()
    fireEvent.click(pick('Priya Shah'))
    search('lena')
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(within(bar()!).getByText('1 selected')).toBeTruthy()
  })

  it('moves people of different jobs to the stages they share, with one Undo', async () => {
    await open()
    fireEvent.click(pick('Priya Shah'))
    fireEvent.click(pick('Lena Vogt'))
    await waitFor(() =>
      expect(
        within(bar()!)
          .getByRole('button', { name: /^Move to/ })
          .hasAttribute('disabled'),
      ).toBe(false),
    )
    press(/^Move to/)
    // Only one of the two jobs has it.
    expect(screen.queryByRole('option', { name: /Phone call/ })).toBeNull()
    fireEvent.click(option(/^Interview/))
    expect(await screen.findByText('2 candidates moved to Interview')).toBeTruthy()
    expect([stageOf('research', 'priya-r'), stageOf('data', 'lena-x')]).toEqual([
      'interview',
      'interview',
    ])
    expect(bar()).toBeNull()
    await waitFor(() => expect(rows().every((row) => row.includes('Interview'))).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('2 candidates moved back')).toBeTruthy()
    expect([stageOf('research', 'priya-r'), stageOf('data', 'lena-x')]).toEqual([
      'applied',
      'offer',
    ])
  })

  it('says who stayed when one job refuses', async () => {
    const move = vi.mocked(requests.bulkMoveStage)
    const through = move.getMockImplementation()!
    move.mockImplementation((jobId, body) =>
      jobId === 'data' ? Promise.reject(new Error('no')) : through(jobId, body),
    )
    await open()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all candidates' }))
    await waitFor(() =>
      expect(
        within(bar()!)
          .getByRole('button', { name: /^Move to/ })
          .hasAttribute('disabled'),
      ).toBe(false),
    )
    press(/^Move to/)
    fireEvent.click(option(/^Shortlisted/))
    expect(await screen.findByText('1 of 2 candidates couldn’t be moved')).toBeTruthy()
    expect(stageOf('data', 'lena-x')).toBe('offer')
  })

  it('follows everyone ticked, each in their own job, and undoes it', async () => {
    await open()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all candidates' }))
    press('More actions')
    fireEvent.click(option('Follow'))
    expect(await screen.findByText('Following 2 candidates')).toBeTruthy()
    expect(vi.mocked(requests.followApplication).mock.calls).toEqual([
      ['research', 'priya-r', true],
      ['data', 'lena-x', true],
    ])
    await waitFor(() => expect(screen.getAllByRole('img', { name: 'Following' })).toHaveLength(2))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(screen.queryByRole('img', { name: 'Following' })).toBeNull())
  })

  it('writes to each about their own job', async () => {
    vi.spyOn(requests, 'getEmailTemplates').mockResolvedValue([
      {
        id: 't1',
        name: 'Next steps',
        subject: '{{job_title}}: next steps',
        body: 'Hi {{first_name}}, about {{job_title}}.',
      },
    ] as never)
    const post = vi
      .spyOn(requests, 'sendApplicationEmail')
      .mockImplementation((_, id) => Promise.resolve({ id: `m-${id}` }) as never)
    await open()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all candidates' }))
    await waitFor(() =>
      expect(within(bar()!).getByRole('button', { name: 'Email' }).hasAttribute('disabled')).toBe(
        false,
      ),
    )
    press('Email')
    fireEvent.click(await screen.findByRole('button', { name: /Templates/ }))
    fireEvent.click(await screen.findByRole('option', { name: /Next steps/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Send 2 emails' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
    expect(post.mock.calls.map(([job, id, { subject, body }]) => [job, id, subject, body])).toEqual(
      [
        ['research', 'priya-r', 'UX Researcher: next steps', 'Hi Priya, about UX Researcher.'],
        ['data', 'lena-x', 'Data Analyst: next steps', 'Hi Lena, about Data Analyst.'],
      ],
    )
  })

  it('disqualifies them in every job from one dialog', async () => {
    await open()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all candidates' }))
    await waitFor(() =>
      expect(
        within(bar()!).getByRole('button', { name: 'Disqualify' }).hasAttribute('disabled'),
      ).toBe(false),
    )
    press('Disqualify')
    fireEvent.click(await screen.findByLabelText('Disqualify candidate'))
    fireEvent.click(await screen.findByRole('option', { name: 'Unresponsive' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Don’t notify' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Disqualify' }))
    expect(await screen.findByText('2 candidates moved to Disqualified')).toBeTruthy()
    expect([stageOf('research', 'priya-r'), stageOf('data', 'lena-x')]).toEqual([
      'disqualified',
      'disqualified',
    ])
  })
})

describe('a row’s menu', () => {
  it('keeps the row highlighted while it is open', async () => {
    await open()
    const row = screen.getAllByRole('row')[1]!
    const more = within(row).getByRole('button', { name: 'More actions for Priya Shah' })
    expect(more.getAttribute('aria-expanded')).toBe('false')
    fireEvent.contextMenu(row)
    // The row's fill follows this (TableRow).
    expect(more.getAttribute('aria-expanded')).toBe('true')
  })

  it('acts on everyone ticked from a ticked row', async () => {
    await open()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all candidates' }))
    fireEvent.contextMenu(screen.getAllByRole('row')[1]!)
    fireEvent.click(await screen.findByRole('option', { name: /^Follow/ }))
    expect(await screen.findByText('Following 2 candidates')).toBeTruthy()
  })
})

describe('the filters that are on or off', () => {
  afterEach(() => window.localStorage.clear())

  it('finds new, reviewed, followed and tagged applicants', async () => {
    const [priya] = applications.research ?? []
    Object.assign(priya!, { opened: false, followed: true, tag_ids: ['urgent'] })
    for (const [query, name] of [
      ['only=unopened', 'Priya'],
      ['only=reviewed', 'Lena'],
      ['only=followed', 'Priya'],
      ['tag=urgent', 'Priya'],
    ]) {
      await open(`?${query}`)
      // Priya's other applications are reviewed, and in progress too.
      expect(rows().some((row) => row.startsWith(name!))).toBe(true)
      expect(rows().some((row) => row.startsWith(name === 'Priya' ? 'Lena' : 'Nobody'))).toBe(false)
      cleanup()
    }
  })

  it('shows one as a chip, and takes it off', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    fireEvent.click(option('Following'))
    await waitFor(() => expect(window.location.search).toContain('only=followed'))
    await waitFor(() => expect(rows()).toEqual([]))
    fireEvent.click(screen.getByRole('button', { name: 'Remove Following filter' }))
    await waitFor(() => expect(rows()).toHaveLength(2))
  })

  it('finds nobody under Starred until someone is starred', async () => {
    await open('?only=starred')
    expect(rows()).toEqual([])
  })
})
