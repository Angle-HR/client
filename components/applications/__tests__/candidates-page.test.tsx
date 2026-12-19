import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApplicationsView } from '@/components/applications/applications-view'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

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
  [`/jobs/${JOB}/stages`]: [
    { id: 's1', key: 'applied', name: 'Applied', kind: 'applied' },
    { id: 's2', key: 'shortlisted', name: 'Shortlisted', kind: 'shortlisted' },
  ],
  '/hiring/tags': [{ id: 't1', name: 'Strong', color: 'green' }],
  '/hiring/disqualification-reasons': [],
  '/hiring/applicant-settings': { send_status_emails: false },
}

type Call = FakeRequest
let calls: Call[] = []
/** What the server keeps when tags are set; by default, the known ones it was sent. */
let keptTags: string[] | null = null

function reply(config: Call): unknown {
  const url = config.url
  if (url in ROUTES) return ROUTES[url]
  if (config.method === 'put' && url.endsWith('/tags')) {
    const sent = sentJson<{ tag_ids: string[] }>(config).tag_ids
    const known = ROUTES['/hiring/tags'] as Array<{ id: string }>
    return known.filter((tag) => (keptTags ?? sent).includes(tag.id))
  }
  if (url === `/jobs/${JOB}/applications`) {
    const q = (config.params.q ?? '').toLowerCase()
    const items = ROWS.filter((row) => row.name.toLowerCase().includes(q))
    return { items, counts: { received: items.length }, stage_counts: { s1: items.length } }
  }
  const one = ROWS.find((row) => url === `/jobs/${JOB}/applications/${row.id}`)
  if (one) return { ...one, can_decide: true, tags: [] }
  if (url.endsWith('/activity')) return { items: [] }
  return []
}

/**
 * Writes to a URL matching `hold`, and reads matching `holdRead`, wait for
 * `release()`. Writes matching `fail` answer 500.
 */
let hold: RegExp | null = null
let holdRead: RegExp | null = null
let fail: RegExp | null = null
let waiting: Array<{ url: string; go: () => void }> = []
/** Lets the held requests go: all of them, or those whose URL matches `only`. */
function release(only?: RegExp): Promise<void> {
  return act(async () => {
    const now = waiting.filter((item) => !only || only.test(item.url))
    waiting = waiting.filter((item) => !now.includes(item))
    for (const { go } of now) go()
  })
}

/** Reads of one application's own record: each is logged as opening it. */
function recordReads(appId: string): number {
  return calls.filter(
    (call) => call.method === 'get' && call.url === `/jobs/${JOB}/applications/${appId}`,
  ).length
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
  hold = null
  holdRead = null
  keptTags = null
  fail = null
  waiting = []
  calls = fakeFetch(async (request) => {
    const { url } = request
    const write = request.method !== 'get'
    const held = write ? hold : holdRead
    if (held?.test(url)) await new Promise<void>((go) => waiting.push({ url, go }))
    if (write && fail?.test(url)) return json({ error: { message: 'Server error' } }, 500)
    return json({ data: reply(request) })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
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
    const searches = listRequests().filter((call) => call.params.q)
    expect(searches.map((call) => call.params.q)).toEqual(['anna'])
  })
})

describe('candidates page layout', () => {
  // The list's own box: the one after the pinned toolbar (its 20px top gap
  // now ends the toolbar, so the toolbar stays the same height when pinned).
  const listWrapper = (el: HTMLElement): string[] =>
    (el.closest('div.pb-\\[24px\\]') as HTMLElement).className.split(/\s+/)

  it('starts the table 32px in, on the header line', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    const sides = listWrapper(screen.getByRole('table', { name: 'Candidates' }))
    expect(sides).toContain('px-[32px]')
    expect(sides).not.toContain('px-[24px]')
  })

  it('starts the empty message 32px in too, with no padding of its own', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    fireEvent.change(screen.getByPlaceholderText('Search'), { target: { value: 'nobody' } })
    const message = await screen.findByText(/No candidates match/)
    expect(listWrapper(message)).toContain('px-[32px]')
    expect(message.className).not.toMatch(/\bp[xl]-/)
  })
})

describe('changes show before the server answers', () => {
  it('Follow changes at once, and the record is not read again', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    // The star and the button by the name both follow.
    const [star] = await screen.findAllByRole('button', { name: 'Follow' })
    const reads = recordReads('a1')
    hold = /\/follow$/

    fireEvent.click(star!)
    expect(await screen.findAllByRole('button', { name: 'Unfollow' })).toHaveLength(2)
    expect(waiting).toHaveLength(1)

    await release()
    await waitFor(() => expect(calls.some((call) => call.method === 'put')).toBe(true))
    expect(screen.getAllByRole('button', { name: 'Unfollow' })).toHaveLength(2)
    expect(recordReads('a1')).toBe(reads)
  })

  it('two quick Follow clicks are sent in order and end where the last one left', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    hold = /\/follow$/
    const [star] = await screen.findAllByRole('button', { name: 'Follow' })
    fireEvent.click(star!)
    const [again] = await screen.findAllByRole('button', { name: 'Unfollow' })
    fireEvent.click(again!)
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(2))
    // The second waits for the first, so the server sees them in order.
    expect(waiting).toHaveLength(1)

    // The first answer doesn't put the star back while the second is on its way.
    await release()
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(2)

    await release()
    const sent = calls.filter((call) => call.url.endsWith('/follow')).map((call) => call.method)
    expect(sent).toEqual(['put', 'delete'])
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(2)
  })

  it('a failed tag change puts back the tags, not a Follow still on its way', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    hold = /\/(tags|follow)$/
    fail = /\/tags$/
    fireEvent.click(await screen.findByRole('button', { name: 'Add tag' }))
    const strong = await screen.findByRole('checkbox', { name: 'Strong' })
    fireEvent.click(strong)
    await waitFor(() => expect(strong).toBeChecked())
    const [star] = screen.getAllByRole('button', { name: 'Follow' })
    fireEvent.click(star!)
    await waitFor(() => expect(waiting).toHaveLength(2))
    const lists = listRequests().length

    await release(/\/tags$/)
    expect(await screen.findByText(/Server error|did not go through/)).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Strong' })).not.toBeChecked()
    expect(screen.getAllByRole('button', { name: 'Unfollow' })).toHaveLength(2)
    // The list keeps the star too: it doesn't reload while the Follow is on its way.
    expect(screen.getByTitle('Following')).toBeInTheDocument()
    expect(listRequests()).toHaveLength(lists)

    await release()
    expect(screen.getAllByRole('button', { name: 'Unfollow' })).toHaveLength(2)
  })

  it('says a move is done as soon as the server answers, not after the lists reload', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    await waitFor(() => expect(panel).toHaveTextContent('in Applied Stage'))
    holdRead = new RegExp(`/jobs/${JOB}/applications$`)
    fireEvent.click(screen.getByRole('button', { name: 'Move to' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: /Shortlisted/ }))
    expect(await screen.findByText('Anna moved to Shortlisted')).toBeInTheDocument()
    // The lists are still reloading.
    expect(waiting.length).toBeGreaterThan(0)
    await release()
  })

  it('a Follow the server refuses goes back, and says so', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fail = /\/follow$/
    // Any reload of the candidate waits, so the screen has to go back by itself.
    holdRead = /\/applications\/a1$/
    const [star] = await screen.findAllByRole('button', { name: 'Follow' })
    const reads = recordReads('a1')
    fireEvent.click(star!)
    expect(await screen.findByText(/Server error|did not go through/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Unfollow' })).toBeNull()
    expect(recordReads('a1')).toBe(reads)
    await release()
  })

  it('a tag is ticked at once, and the boxes stay usable while it saves', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(await screen.findByRole('button', { name: 'Add tag' }))
    const strong = await screen.findByRole('checkbox', { name: 'Strong' })
    hold = /\/tags$/

    fireEvent.click(strong)
    await waitFor(() => expect(strong).toBeChecked())
    expect(strong).toBeEnabled()
    expect(waiting).toHaveLength(1)
    await release()
    await waitFor(() => expect(calls.some((call) => call.method === 'put')).toBe(true))
    expect(strong).toBeChecked()
  })

  it('once the server answers, the tags it kept are the ones shown', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(await screen.findByRole('button', { name: 'Add tag' }))
    const strong = await screen.findByRole('checkbox', { name: 'Strong' })
    // Say the tag was deleted meanwhile, so the server keeps none.
    keptTags = []
    hold = /\/tags$/
    fireEvent.click(strong)
    await waitFor(() => expect(strong).toBeChecked())
    await release()
    await waitFor(() => expect(strong).not.toBeChecked())
  })

  it('a stage move shows at once, in the panel and in the tab counts', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    await waitFor(() => expect(panel).toHaveTextContent('in Applied Stage'))
    const reads = recordReads('a1')
    hold = /\/stage$/

    fireEvent.click(screen.getByRole('button', { name: 'Move to' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: /Shortlisted/ }))
    await waitFor(() => expect(panel).toHaveTextContent('in Shortlisted Stage'))
    expect(waiting).toHaveLength(1)
    // Another move can follow straight away.
    expect(screen.getByRole('button', { name: 'Move to' })).toBeEnabled()

    await release()
    expect(recordReads('a1')).toBe(reads)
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

describe('candidates grid view', () => {
  it('switches the table for one column per stage, and back', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    fireEvent.click(screen.getByRole('button', { name: 'Grid view' }))
    expect(screen.queryByRole('table', { name: 'Candidates' })).toBeNull()
    const applied = screen.getByRole('region', { name: 'Applied' })
    expect(
      [...applied.querySelectorAll('article')].map((card) => card.getAttribute('aria-label')),
    ).toEqual(['Anna Bell', 'Ben Cole', 'Cara Diaz'])
    expect(screen.getByRole('region', { name: 'Shortlisted' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'List view' }))
    expect(screen.getByRole('table', { name: 'Candidates' })).toBeInTheDocument()
  })

  it('opens a candidate from their card', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    fireEvent.click(screen.getByRole('button', { name: 'Grid view' }))
    fireEvent.click(screen.getByRole('article', { name: 'Ben Cole' }))
    expect(await screen.findByRole('dialog', { name: 'Ben Cole' })).toBeInTheDocument()
  })
})

describe('stage bar and search while scrolling', () => {
  it('stay pinned under the top bar, on the card background, as the page scrolls', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    const pinned = screen.getByRole('tablist', { name: 'Candidate stage' }).closest('.sticky')
    expect(pinned).not.toBeNull()
    const block = pinned as HTMLElement
    expect(block.className.split(/\s+/)).toEqual(
      expect.arrayContaining(['sticky', 'top-0', 'z-10', 'bg-bg-secondary']),
    )
    // The search pins with the bar, in the same block.
    expect(block.contains(screen.getByPlaceholderText('Search'))).toBe(true)
    // A sticky element only sticks inside its parent, so its parent must be
    // the page's scroll area itself, not a wrapper as tall as the block.
    const scroller = block.parentElement as HTMLElement
    expect(scroller.className.split(/\s+/)).toContain('overflow-y-auto')
    // The header and the list scroll in the same area, above and below it,
    // and the list is not part of what stays pinned.
    expect(scroller.contains(screen.getByRole('heading', { name: 'Designer' }))).toBe(true)
    const table = screen.getByRole('table', { name: 'Candidates' })
    expect(scroller.contains(table)).toBe(true)
    expect(block.contains(table)).toBe(false)
  })

  it('keeps 20px under the search, inside the pinned block, not above the list', async () => {
    renderPage()
    const table = await screen.findByRole('table', { name: 'Candidates' })
    const block = screen.getByRole('tablist', { name: 'Candidate stage' }).closest('.sticky')
    expect((block as HTMLElement).className.split(/\s+/)).toContain('pb-[20px]')
    const list = block?.nextElementSibling as HTMLElement
    expect(list.contains(table)).toBe(true)
    expect(list.className).not.toMatch(/(^|\s)(pt|py|p)-/)
  })

  it('pin the grid column titles just under that block, at its measured height', async () => {
    // jsdom lays nothing out: report a size for the pinned block alone.
    const observed = new Map<Element, () => void>()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly report: ResizeObserverCallback) {}
        observe(node: Element) {
          observed.set(node, () => this.report([], this as unknown as ResizeObserver))
        }
        unobserve() {}
        disconnect() {}
      },
    )
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    const block = screen
      .getByRole('tablist', { name: 'Candidate stage' })
      .closest('.sticky') as HTMLElement
    vi.spyOn(block, 'getBoundingClientRect').mockReturnValue({ height: 101.5 } as DOMRect)
    act(() => observed.get(block)?.())
    fireEvent.click(screen.getByRole('button', { name: 'Grid view' }))
    const applied = screen.getByRole('region', { name: 'Applied' })
    const title = document.getElementById(applied.getAttribute('aria-describedby') ?? '')
    const titles = title?.parentElement?.parentElement as HTMLElement
    expect(titles.className).toMatch(/\bsticky\b/)
    expect(titles.style.top).toBe('101.5px')
  })
})
