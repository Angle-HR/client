import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApplicationsView } from '@/components/applications/applications-view'
import { axiosInstance } from '@/config/axios'

import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/job1',
  useSearchParams: () => new URLSearchParams(),
}))

// The candidates page of one job, against a fake API: three candidates in Applied.
const JOB = 'job1'
const ROWS = ['Anna Bell', 'Ben Cole', 'Cara Diaz'].map((name, i) => ({
  id: `a${i + 1}`,
  name,
  email: `${name.split(' ')[0]?.toLowerCase()}@example.com`,
  status: 'received',
  stage_id: 's1',
  submitted_at: `2026-12-0${3 - i}T10:00:00Z`,
}))
const ROUTES: Record<string, unknown> = {
  '/hiring/me': { user_id: 'u1', permissions: [] },
  [`/jobs/${JOB}`]: { id: JOB, title: 'Designer', created_by: 'u1', status: 'open' },
  [`/jobs/${JOB}/members`]: [],
  '/hiring/people': [],
  [`/jobs/${JOB}/stages`]: [{ id: 's1', key: 'applied', name: 'Applied', kind: 'applied' }],
  '/hiring/tags': [{ id: 't1', name: 'Strong', color: 'green' }],
  '/hiring/disqualification-reasons': [],
  '/hiring/applicant-settings': { send_status_emails: false },
}

type Call = InternalAxiosRequestConfig
const realAdapter = axiosInstance.defaults.adapter
let calls: Call[] = []

function reply(config: Call): unknown {
  const url = config.url ?? ''
  if (url in ROUTES) return ROUTES[url]
  if (url === `/jobs/${JOB}/applications`) {
    const q = String((config.params as { q?: string } | undefined)?.q ?? '').toLowerCase()
    const items = ROWS.filter((row) => row.name.toLowerCase().includes(q))
    return { items, counts: { received: items.length }, stage_counts: { s1: items.length } }
  }
  const one = ROWS.find((row) => url === `/jobs/${JOB}/applications/${row.id}`)
  if (one) return { ...one, can_decide: true, tags: [] }
  if (url.endsWith('/activity')) return { items: [] }
  return []
}

function listRequests(): Call[] {
  return calls.filter((call) => call.url === `/jobs/${JOB}/applications`)
}

function renderPage(): void {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ApplicationsView jobId={JOB} />
    </QueryClientProvider>,
  )
}

async function openCandidate(name: string): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name }))
  return screen.findByRole('dialog', { name })
}

function press(key: string, options: KeyboardEventInit = {}): void {
  fireEvent.keyDown(document.activeElement ?? document.body, { key, ...options })
}

beforeEach(() => {
  calls = []
  axiosInstance.defaults.adapter = (async (config) => {
    calls.push(config)
    return { data: { data: reply(config) }, status: 200, statusText: 'OK', headers: {}, config }
  }) as AxiosAdapter
})
afterEach(() => {
  cleanup()
  axiosInstance.defaults.adapter = realAdapter
})

describe('candidates page requests', () => {
  it('asks for the list once on load, not once per way of writing the same query', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    expect(listRequests()).toHaveLength(1)
  })

  it('waits for a pause in typing before it searches', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    const search = screen.getByPlaceholderText('Search')
    for (const text of ['a', 'an', 'ann', 'anna'])
      fireEvent.change(search, { target: { value: text } })

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Ben Cole' })).toBeNull())
    const searches = listRequests().filter((call) => (call.params as { q?: string }).q)
    expect(searches.map((call) => (call.params as { q: string }).q)).toEqual(['anna'])
  })
})

describe('candidate panel keyboard', () => {
  it('moves focus into the panel, keeps Tab inside it, and gives focus back on close', async () => {
    renderPage()
    const row = await screen.findByRole('button', { name: 'Anna Bell' })
    row.focus()
    const panel = await openCandidate('Anna Bell')
    expect(panel.contains(document.activeElement)).toBe(true)

    const focusable = [
      ...panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])'),
    ]
    focusable.at(-1)?.focus()
    press('Tab')
    expect(document.activeElement).toBe(focusable[0])
    press('Tab', { shiftKey: true })
    expect(document.activeElement).toBe(focusable.at(-1))

    press('Escape')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(row)
  })

  it('Escape in the tag menu closes the menu, and only the next one closes the candidate', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    const addTag = await screen.findByRole('button', { name: 'Add tag' })
    fireEvent.click(addTag)
    expect(addTag).toHaveAttribute('aria-expanded', 'true')

    act(() => press('Escape'))
    expect(addTag).toHaveAttribute('aria-expanded', 'false')
    expect(panel).toBeInTheDocument()

    act(() => press('Escape'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('Escape while typing a note leaves the candidate open', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(screen.getByRole('tab', { name: 'Notes' }))
    const note = await screen.findByPlaceholderText('Add context for your team')
    note.focus()

    act(() => press('Escape'))
    expect(panel).toBeInTheDocument()

    note.blur()
    act(() => press('Escape'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('the arrow used to walk to the next candidate keeps focus', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    const next = await screen.findByRole('button', { name: 'Next candidate' })
    next.focus()
    fireEvent.click(next)

    const panel = await screen.findByRole('dialog', { name: 'Ben Cole' })
    expect(document.activeElement).toBe(panel.querySelector('[aria-label="Next candidate"]'))
  })
})
