// The Candidates page against the mock server's own rules (scripts/mock-api/candidates.mjs),
// which follow the real ones: one row per person, on one application.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CandidatesRoute from '@/app/dashboard/candidates/page'
import { toCandidatePage, type ApiCandidatePage } from '@/lib/candidates/api'
import { keepListPosition } from '@/lib/candidates/list-position'
import { candidateListParams } from '@/lib/candidates/view'
import { requests } from '@/lib/requests'
import { candidatePage } from '@/scripts/mock-api/candidates.mjs'

const push = vi.hoisted(() => vi.fn())
const listeners = new Set<() => void>()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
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

const STAGES = [
  ['applied', 'Applied'],
  ['shortlisted', 'Shortlisted'],
  ['interview', 'Interview'],
  ['offer', 'Offer'],
  ['hired', 'Hired'],
  ['disqualified', 'Disqualified'],
].map(([key, name]) => ({ id: key, key, name }))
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
  { source = 'direct', withdrawn = false } = {},
) => ({
  id,
  name,
  email: `${name.split(' ')[0]?.toLowerCase()}@example.test`,
  source,
  stage_id: stage,
  status: withdrawn ? 'withdrawn' : (status[stage] ?? 'in_review'),
  submitted_at: new Date(Date.now() - days * 86_400_000).toISOString(),
})
type App = ReturnType<typeof app>

let applications: Record<string, App[]>
const everyone = (): Record<string, App[]> => ({
  research: [
    app('priya-r', 'Priya Shah', 'applied', 1, { source: 'linkedin' }),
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

beforeEach(() => {
  applications = everyone()
  const replace = window.history.replaceState.bind(window.history)
  vi.spyOn(window.history, 'replaceState').mockImplementation((...args) => {
    replace(...args)
    listeners.forEach((notify) => notify())
  })
  vi.spyOn(requests, 'getCandidates').mockImplementation((view, cursor) =>
    Promise.resolve(
      toCandidatePage(
        candidatePage(
          { jobs: JOBS, stages: STAGES, applications },
          candidateListParams(view, new Date(), cursor),
        ) as ApiCandidatePage,
      ),
    ),
  )
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  push.mockReset()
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
/** Each row as "Name | Job | Stage | Applied". */
const rows = (): string[] =>
  screen
    .queryAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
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
  it('opens on Active, with each person once', async () => {
    await open()
    expect(tab(/Active/).getAttribute('aria-selected')).toBe('true')
    // Lena is disqualified from one job and still in another: Active only.
    expect(rows()).toEqual([
      'Priya Shah | UX Researcher+2 | Applied | Yesterday',
      'Lena Vogt | Data Analyst+1 | Offer | 9 days ago',
    ])
  })

  it('names the other jobs on "+2"', async () => {
    await open()
    expect(screen.getByText('Also applied for Data Analyst, Product Designer')).toBeTruthy()
  })

  it('counts people, and keeps the counts while searching', async () => {
    await open()
    const counts = (): Array<string | null> =>
      screen.getAllByRole('tab').map((item) => item.textContent)
    expect(counts()).toEqual(['Active·2', 'Hired·1', 'Disqualified·2', 'All·5'])
    search('priya')
    await waitFor(() => expect(rows()).toHaveLength(1))
    expect(counts()).toEqual(['Active·2', 'Hired·1', 'Disqualified·2', 'All·5'])
  })

  it('shows the hired application, not a newer one', async () => {
    await open('?tab=hired')
    expect(rows()).toEqual(['Omar Aziz | UX Researcher+1 | Hired | 12 days ago'])
  })

  it('puts the withdrawn with the disqualified', async () => {
    await open('?tab=disqualified')
    expect(rows()).toEqual([
      'Bea Lund | Product Designer | Disqualified | 4 days ago',
      'Tom Reid | Data Analyst | Withdrawn | 6 days ago',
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
      expect(rows()).toEqual(['Priya Shah | Product Designer+2 | Interview | 5 days ago']),
    )
  })

  it('needs every filter to match the same application', async () => {
    // Priya came through LinkedIn, and is in Interview, but not in one application.
    await open('?source=linkedin&stage=Interview')
    expect(rows()).toEqual([])
    expect(screen.getByText('No candidates found')).toBeTruthy()
  })

  it('offers the active stages on Active, all on All and none elsewhere', async () => {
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
    expect(screen.getByText('No active candidates')).toBeTruthy()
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
  it('goes to the application shown, by the row or by the link on the name', async () => {
    await open('?job=design')
    const link = screen.getByRole('link', { name: 'Priya Shah' })
    const href = link.getAttribute('href') ?? ''
    expect(href).toMatch(/^\/dashboard\/jobs\/design\/applications\?candidate=priya-d&full=1/)
    fireEvent.click(screen.getByText('Interview'))
    expect(push).toHaveBeenCalledWith(href)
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

  it('remembers the place on the way to a profile, and forgets it elsewhere', async () => {
    await open()
    const scroller = screen.getByRole('table').parentElement as HTMLElement
    scroller.scrollTop = 40
    fireEvent.scroll(scroller)
    window.history.pushState(null, '', '/dashboard/jobs/design/applications')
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
