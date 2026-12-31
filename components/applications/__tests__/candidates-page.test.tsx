import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
/** Every candidate's timeline, newest first. */
let activity: unknown[] = []
/** Every candidate's interviews. */
let interviews: unknown[] = []
/** Added to every candidate's own record, e.g. links and answers. */
let detailExtra: Record<string, unknown> = {}
/**
 * The person's mailbox (not in the API yet): null answers 404, as staging does,
 * so nothing waits for a connection.
 */
let mailbox: Record<string, unknown> | null = null
/** How connecting ends: connected, connected without the calendar, or refused. */
let mailboxOutcome: 'ok' | 'partial' | 'fail' = 'ok'
/** Every candidate's emails, as the API lists them. */
let emails: unknown[] = []
/** The workspace's email templates. */
let templates: unknown[] = []
/** The resume as the server read it (not in the API yet): null answers 404. */
let parsedResume: Record<string, unknown> | null = null
/** Added to the job, e.g. its skills. */
let jobExtra: Record<string, unknown> = {}

/** Sends the list one candidate a page. */
let paged = false
/** Candidates nobody has opened; reading a record opens it. */
const unopened = new Set<string>()

function reply(config: Call): unknown {
  const url = config.url
  if (url === `/jobs/${JOB}`) return { ...(ROUTES[url] as object), ...jobExtra }
  if (url in ROUTES) return ROUTES[url]
  if (url.endsWith('/parsed-resume')) return parsedResume
  if (config.method === 'put' && url.endsWith('/tags')) {
    const sent = sentJson<{ tag_ids: string[] }>(config).tag_ids
    const known = ROUTES['/hiring/tags'] as Array<{ id: string }>
    return known.filter((tag) => (keptTags ?? sent).includes(tag.id))
  }
  if (url === `/jobs/${JOB}/applications`) {
    const q = (config.params.q ?? '').toLowerCase()
    const items = ROWS.filter((row) => row.name.toLowerCase().includes(q))
      .map((row) => (unopened.has(row.id) ? { ...row, opened: false } : row))
      .filter((row) => config.params.new !== 'true' || unopened.has(row.id))
    if (paged) {
      const at = Number(config.params.cursor ?? 0)
      return { items: items.slice(at, at + 1), next_cursor: items[at + 1] ? String(at + 1) : '' }
    }
    return { items, counts: { received: items.length }, stage_counts: { s1: items.length } }
  }
  const one = ROWS.find((row) => url === `/jobs/${JOB}/applications/${row.id}`)
  if (one) unopened.delete(one.id)
  if (one) return { ...one, can_decide: true, tags: [], ...detailExtra }
  if (url.endsWith('/activity')) return { items: activity }
  if (url.endsWith('/interviews')) return interviews
  if (url.endsWith('/emails')) {
    if (config.method !== 'post') return emails
    const sent = sentJson<{ subject: string; body: string }>(config)
    return { id: 'm-new', ...sent, status: 'sent', sent_at: '2026-12-21T09:00:00Z' }
  }
  if (url === '/hiring/email-templates') {
    if (config.method !== 'post') return templates
    return { id: 'et-new', ...sentJson<Record<string, unknown>>(config) }
  }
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

function renderPage(): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ApplicationsView jobId={JOB} />
    </QueryClientProvider>,
  )
  return client
}

async function openCandidate(name: string): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name }))
  return screen.findByRole('dialog', { name })
}

/** Writes in the message, which is an editable box with variables as chips. */
function typeMessage(box: HTMLElement, text: string): void {
  box.textContent = text
  fireEvent.input(box)
}

function press(key: string, options: KeyboardEventInit = {}): void {
  fireEvent.keyDown(document.activeElement ?? document.body, { key, ...options })
}

beforeEach(() => {
  window.sessionStorage.clear()
  paged = false
  unopened.clear()
  hold = null
  holdRead = null
  keptTags = null
  activity = []
  interviews = []
  detailExtra = {}
  mailbox = null
  mailboxOutcome = 'ok'
  emails = []
  templates = []
  parsedResume = null
  jobExtra = {}
  window.localStorage.clear()
  fail = null
  waiting = []
  calls = fakeFetch(async (request) => {
    const { url } = request
    const write = request.method !== 'get'
    const held = write ? hold : holdRead
    if (held?.test(url)) await new Promise<void>((go) => waiting.push({ url, go }))
    if (write && fail?.test(url)) return json({ error: { message: 'Server error' } }, 500)
    if (url.endsWith('/parsed-resume') && !parsedResume) {
      return json({ error: { code: 'NOT_FOUND' } }, 404)
    }
    if (url.endsWith('/applications/export')) return new Response('the file')
    // Not in the API yet, so staging has none.
    if (url === '/hiring/signatures') return json({ error: { code: 'NOT_FOUND' } }, 404)
    if (url === '/hiring/mailbox') {
      if (request.method === 'get') {
        return mailbox ? json({ data: mailbox }) : json({ error: { code: 'NOT_FOUND' } }, 404)
      }
      if (request.method === 'post') {
        if (mailboxOutcome === 'fail') return json({ error: { message: 'Bad gateway' } }, 502)
        const { provider } = sentJson<{ provider: string }>(request)
        mailbox = {
          provider,
          email: 'me@example.com',
          mail: true,
          calendar: mailboxOutcome === 'ok',
        }
        return json({ data: mailbox })
      }
      mailbox = { provider: '', email: '', mail: false, calendar: false }
      return json({ data: {} })
    }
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

describe('candidates page filters', () => {
  const pick = (name: string): void => {
    if (!screen.queryByRole('listbox', { name: 'Filter by' }))
      fireEvent.click(screen.getByRole('button', { name: /^Filter/ }))
    fireEvent.click(screen.getByRole('option', { name }))
  }

  it('asks the server for the applications nobody has opened', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    pick('New applicants')
    await waitFor(() => expect(listRequests().at(-1)?.params.new).toBe('true'))
  })

  it('drops a New candidate from the filter once they were opened and closed', async () => {
    for (const { id } of ROWS) unopened.add(id)
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    pick('New applicants')
    await waitFor(() => expect(listRequests().at(-1)?.params.new).toBe('true'))
    press('Escape')
    const panel = await openCandidate('Anna Bell')
    await waitFor(() => expect(unopened.size).toBe(ROWS.length - 1))
    await within(panel).findByRole('button', { name: 'Star' })
    // Still listed while open, for the panel's arrows.
    expect(screen.getByRole('button', { name: 'Anna Bell' })).toBeInTheDocument()
    press('Escape')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Anna Bell' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Ben Cole' })).toBeInTheDocument()
  })

  it('loads every page before it sorts by anything but newest first', async () => {
    paged = true
    renderPage()
    await screen.findByRole('button', { name: 'Load more' })
    expect(screen.queryByRole('button', { name: 'Ben Cole' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Sort' }))
    fireEvent.click(screen.getByRole('option', { name: 'Stage' }))
    expect(await screen.findByRole('button', { name: 'Ben Cole' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull())
  })

  it('finds a starred candidate on a page that was not loaded yet', async () => {
    paged = true
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }))
    const ben = await screen.findByRole('button', { name: 'Ben Cole' })
    fireEvent.click(ben)
    fireEvent.click(await screen.findByRole('button', { name: 'Star' }))
    cleanup()
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    expect(screen.queryByRole('button', { name: 'Ben Cole' })).toBeNull()
    pick('Starred')
    expect(await screen.findByRole('button', { name: 'Ben Cole' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anna Bell' })).toBeNull()
  })
})

describe('candidates page layout', () => {
  // The list's own box: the one after the pinned toolbar (its 20px top gap
  // now ends the toolbar, so the toolbar stays the same height when pinned).
  const listWrapper = (el: HTMLElement): string[] =>
    (el.closest('div.pb-\\[24px\\]') as HTMLElement).className.split(/\s+/)

  it('runs the table across the card, as in Figma, so the names land on the title line', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    const sides = listWrapper(screen.getByRole('table', { name: 'Candidates' }))
    expect(sides.some((name) => /^p[xl]-/.test(name))).toBe(false)
  })

  it('shows the jobs page’s "nothing matches" when a search or filter hides everyone, and clears both', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    const search = screen.getByPlaceholderText('Search')
    fireEvent.change(search, { target: { value: 'nobody' } })
    expect(await screen.findByText('No candidate matching the filters set')).toBeInTheDocument()
    expect(screen.getByText(/^\d+ candidates? hidden by filters$/)).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Candidates' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }))
    expect(await screen.findByRole('button', { name: 'Anna Bell' })).toBeInTheDocument()
    expect(search).toHaveValue('')
  })
})

describe('Star and Follow are separate', () => {
  it('the header star stars, kept for this person in the browser, and does not follow', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(within(panel).getByRole('button', { name: 'Star' }))

    expect(within(panel).getByRole('button', { name: 'Unstar' })).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Follow' })).toBeInTheDocument()
    expect(calls.some((call) => call.url.endsWith('/follow'))).toBe(false)
    expect(JSON.parse(window.localStorage.getItem('openhr.starred.u1')!)).toEqual(['a1'])
    // The row behind the panel shows it at once.
    expect(screen.getByRole('img', { name: 'Starred' })).toBeInTheDocument()
  })

  it('Follow by the name follows and leaves the star alone', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    hold = /\/follow$/
    fireEvent.click(within(panel).getByRole('button', { name: 'Follow' }))
    // The row's mark shows at once (the fake server forgets follows once it answers).
    expect(await screen.findByRole('img', { name: 'Following' })).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Star' })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Starred' })).toBeNull()
    expect(window.localStorage.length).toBe(0)
    await release()
    await waitFor(() => expect(calls.some((call) => call.method === 'put')).toBe(true))
  })

  it('keeps stars after a reload, and Unstar takes them away', async () => {
    window.localStorage.setItem('openhr.starred.u1', JSON.stringify(['a2']))
    renderPage()
    expect(await screen.findByRole('img', { name: 'Starred' })).toBeInTheDocument()
    const panel = await openCandidate('Ben Cole')
    const unstar = within(panel).getByRole('button', { name: 'Unstar' })
    // Not in Figma: a starred star is solid, in the list's Starred pink.
    expect(unstar.querySelector('.text-text-tags-fuchsia')).not.toBeNull()
    fireEvent.click(unstar)
    expect(screen.queryByRole('img', { name: 'Starred' })).toBeNull()
    expect(window.localStorage.getItem('openhr.starred.u1')).toBeNull()
  })
})

describe('Next up', () => {
  const at = (day: number, hour: number, minute = 0) =>
    new Date(2099, 11, day, hour, minute).toISOString()
  const interview = (fields: Record<string, unknown>) => ({
    id: 'i',
    kind: 'phone',
    status: 'scheduled',
    duration_minutes: 30,
    ...fields,
  })

  it('shows the soonest interview still to come, as Figma’s line', async () => {
    interviews = [
      interview({ id: 'later', starts_at: at(20, 9), ends_at: at(20, 9, 30) }),
      interview({ id: 'soon', starts_at: at(12, 11), ends_at: at(12, 11, 30) }),
      interview({ id: 'gone', starts_at: at(1, 9), ends_at: at(1, 9, 30), status: 'cancelled' }),
      interview({
        id: 'past',
        starts_at: '2020-01-01T09:00:00Z',
        ends_at: '2020-01-01T09:30:00Z',
      }),
    ]
    renderPage()
    const panel = await openCandidate('Anna Bell')
    const next = await within(panel).findByRole('button', {
      name: 'Call on 12 Dec 2099 at 11:00 – 11:30.',
    })
    // Figma: a 32px list item with the 14px calendar.
    expect(next).toHaveClass('h-[32px]', 'px-[6px]', 'gap-[8px]')
    expect(next.querySelector('[style*="calendar-solid"]')).not.toBeNull()
  })

  it('writes a call across noon on the 24-hour clock, and names a video call', async () => {
    interviews = [interview({ kind: 'video', starts_at: at(12, 11, 45), ends_at: at(12, 12, 15) })]
    renderPage()
    const panel = await openCandidate('Anna Bell')
    expect(
      await within(panel).findByRole('button', {
        name: 'Video call on 12 Dec 2099 at 11:45 – 12:15.',
      }),
    ).toBeInTheDocument()
  })

  it('opens Communications, where the interviews are', async () => {
    interviews = [interview({ starts_at: at(12, 11), ends_at: at(12, 11, 30) })]
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: /^Call on/ }))
    expect(within(panel).getByRole('tab', { name: /Communications/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('is not there with no interview to come', async () => {
    interviews = [
      interview({
        id: 'past',
        starts_at: '2020-01-01T09:00:00Z',
        ends_at: '2020-01-01T09:30:00Z',
      }),
    ]
    renderPage()
    const panel = await openCandidate('Anna Bell')
    // Contact details is the first block then.
    await within(panel).findByText('Contact details')
    expect(within(panel).queryByText('Next up')).toBeNull()
    expect(within(panel).queryByRole('button', { name: /on \d\d\/\d\d\/\d\d at/ })).toBeNull()
  })
})

describe('changes show before the server answers', () => {
  it('Follow changes at once, and the record is not read again', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    // Only the button by the name follows: the star is Star (see starred.ts).
    const [star] = await screen.findAllByRole('button', { name: 'Follow' })
    const reads = recordReads('a1')
    hold = /\/follow$/

    fireEvent.click(star!)
    expect(await screen.findAllByRole('button', { name: 'Unfollow' })).toHaveLength(1)
    expect(waiting).toHaveLength(1)

    await release()
    await waitFor(() => expect(calls.some((call) => call.method === 'put')).toBe(true))
    expect(screen.getAllByRole('button', { name: 'Unfollow' })).toHaveLength(1)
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
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(1))
    // The second waits for the first, so the server sees them in order.
    expect(waiting).toHaveLength(1)

    // The first answer doesn't put the star back while the second is on its way.
    await release()
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(1)

    await release()
    const sent = calls.filter((call) => call.url.endsWith('/follow')).map((call) => call.method)
    expect(sent).toEqual(['put', 'delete'])
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(1)
  })

  it('a failed tag change puts back the tags, not a Follow still on its way', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    hold = /\/(tags|follow)$/
    fail = /\/tags$/
    fireEvent.click(await screen.findByRole('button', { name: 'Add tag' }))
    const strong = await screen.findByRole('option', { name: 'Strong' })
    fireEvent.click(strong)
    await waitFor(() => expect(strong).toHaveAttribute('aria-selected', 'true'))
    const [star] = screen.getAllByRole('button', { name: 'Follow' })
    fireEvent.click(star!)
    await waitFor(() => expect(waiting).toHaveLength(2))
    const lists = listRequests().length

    await release(/\/tags$/)
    expect(await screen.findByText(/Server error|did not go through/)).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Strong' })).toHaveAttribute('aria-selected', 'false')
    expect(screen.getAllByRole('button', { name: 'Unfollow' })).toHaveLength(1)
    // The list keeps the star too: it doesn't reload while the Follow is on its way.
    expect(screen.getByRole('img', { name: 'Following' })).toBeInTheDocument()
    expect(listRequests()).toHaveLength(lists)

    await release()
    expect(screen.getAllByRole('button', { name: 'Unfollow' })).toHaveLength(1)
  })

  it('says a move is done as soon as the server answers, not after the lists reload', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    await waitFor(() => expect(panel).toHaveTextContent('in Applied Stage'))
    holdRead = new RegExp(`/jobs/${JOB}/applications$`)
    fireEvent.click(screen.getByRole('button', { name: 'Move to' }))
    fireEvent.click(await screen.findByRole('option', { name: /Shortlisted/ }))
    expect(await screen.findByText('Anna moved to Shortlisted')).toBeInTheDocument()
    // The lists are still reloading.
    expect(waiting.length).toBeGreaterThan(0)
    await release()
  })

  it('a move offers Undo, which moves them back to the stage they left', async () => {
    const stages = ROUTES[`/jobs/${JOB}/stages`] as unknown[]
    stages.push({ id: 's3', key: 'interview', name: 'Interview', kind: 'interview' })
    ROWS[1]!.stage_id = 's2'
    try {
      renderPage()
      const panel = await openCandidate('Ben Cole')
      await waitFor(() => expect(panel).toHaveTextContent('in Shortlisted Stage'))
      fireEvent.click(screen.getByRole('button', { name: 'Move to' }))
      fireEvent.click(await screen.findByRole('option', { name: /Interview/ }))
      fireEvent.click(await screen.findByRole('button', { name: 'Move without sending' }))
      expect(await screen.findByText('Ben moved to Interview')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
      expect(await screen.findByText('Ben moved back to Shortlisted')).toBeInTheDocument()
      const moves = calls.filter(
        (call) => call.method !== 'get' && call.url === `/jobs/${JOB}/applications/a2/stage`,
      )
      expect(moves.map((call) => sentJson<{ stage_id: string }>(call).stage_id)).toEqual([
        's3',
        's2',
      ])
    } finally {
      stages.pop()
      ROWS[1]!.stage_id = 's1'
    }
  })

  it('says “Following Anna” once the server takes the Follow', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    const [star] = await screen.findAllByRole('button', { name: 'Follow' })
    fireEvent.click(star!)
    expect(await screen.findByText('Following Anna')).toBeInTheDocument()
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
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Unfollow' })).toBeNull()
    expect(recordReads('a1')).toBe(reads)
    await release()
  })

  it('a tag is ticked at once, and the boxes stay usable while it saves', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(await screen.findByRole('button', { name: 'Add tag' }))
    const strong = await screen.findByRole('option', { name: 'Strong' })
    hold = /\/tags$/

    fireEvent.click(strong)
    await waitFor(() => expect(strong).toHaveAttribute('aria-selected', 'true'))
    expect(strong).not.toHaveAttribute('aria-disabled', 'true')
    expect(waiting).toHaveLength(1)
    await release()
    await waitFor(() => expect(calls.some((call) => call.method === 'put')).toBe(true))
    expect(strong).toHaveAttribute('aria-selected', 'true')
  })

  it('once the server answers, the tags it kept are the ones shown', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(await screen.findByRole('button', { name: 'Add tag' }))
    const strong = await screen.findByRole('option', { name: 'Strong' })
    // Say the tag was deleted meanwhile, so the server keeps none.
    keptTags = []
    hold = /\/tags$/
    fireEvent.click(strong)
    await waitFor(() => expect(strong).toHaveAttribute('aria-selected', 'true'))
    await release()
    await waitFor(() => expect(strong).toHaveAttribute('aria-selected', 'false'))
  })

  it('a stage move shows at once, in the panel and in the tab counts', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    await waitFor(() => expect(panel).toHaveTextContent('in Applied Stage'))
    const reads = recordReads('a1')
    hold = /\/stage$/

    fireEvent.click(screen.getByRole('button', { name: 'Move to' }))
    fireEvent.click(await screen.findByRole('option', { name: /Shortlisted/ }))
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
    fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
    const note = screen.getByPlaceholderText('Add context for your team')
    note.focus()

    act(() => press('Escape'))
    expect(panel).toBeInTheDocument()

    note.blur()
    act(() => press('Escape'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('asks before leaving a note unposted, and Undo brings it back', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(screen.getByRole('tab', { name: 'Notes' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
    fireEvent.change(screen.getByPlaceholderText('Add context for your team'), {
      target: { value: 'Half a thought' },
    })
    // Another tab keeps it.
    fireEvent.click(screen.getByRole('tab', { name: 'Overview' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next candidate' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(await screen.findByRole('dialog', { name: 'Ben Cole' })).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await screen.findByRole('dialog', { name: 'Anna Bell' })
    expect(await screen.findByDisplayValue('Half a thought')).toBeInTheDocument()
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

describe('the tab the panel was left on', () => {
  const on = (name: string) => screen.getByRole('tab', { name }).getAttribute('aria-selected')

  it('stays the same from one candidate to the next, Communications’ own tabs too', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(screen.getByRole('tab', { name: 'Communications' }))
    fireEvent.click(await screen.findByRole('radio', { name: /Events/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Next candidate' }))
    await screen.findByRole('dialog', { name: 'Ben Cole' })
    expect(on('Communications')).toBe('true')
    expect(screen.getByRole('radio', { name: /Events/ })).toBeChecked()
  })

  it('is there again when the panel is opened later', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(screen.getByRole('tab', { name: 'Activity log' }))
    act(() => press('Escape'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await openCandidate('Ben Cole')
    expect(on('Activity log')).toBe('true')
  })
})

describe('the activity log', () => {
  const by = { actor_id: 'u2', actor_name: 'Jerry Ol', created_at: new Date().toISOString() }
  const openLog = async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(screen.getByRole('tab', { name: 'Activity log' }))
    return screen.findByRole('radiogroup', { name: 'Show' })
  }

  it('shows the details of a line that has some, and follows its link', async () => {
    activity = [{ id: 1, type: 'applied', ...by, data: {} }]
    await openLog()
    const line = await screen.findByRole('button', { name: /Anna Bell applied via Careers page/ })
    expect(line).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(line)
    expect(line).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'View application' }))
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true')
  })

  it('shows an email line’s details first, then opens it in its own thread', async () => {
    const mail = { status: 'sent', sender_id: 'u2', sent_at: by.created_at }
    emails = [
      { id: 'm1', subject: 'Follow up', body: 'First words', ...mail },
      { id: 'm2', subject: 'Interview times', body: 'Second words', ...mail },
    ]
    activity = [
      { id: 2, type: 'message_queued', ...by, data: { message_id: 'm2' } },
      { id: 1, type: 'message_queued', ...by, data: { message_id: 'm1' } },
    ]
    for (const [name, body] of [
      ['Follow up', 'First words'],
      ['Interview times', 'Second words'],
    ] as const) {
      await openLog()
      const line = await screen.findByRole('button', { name: new RegExp(`sent ${name}`) })
      fireEvent.click(line)
      expect(line).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByRole('tab', { name: 'Activity log' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      const item = line.closest('li')!
      expect(within(item).getByText(body)).toBeVisible()
      fireEvent.click(within(item).getByRole('button', { name: 'Open email' }))
      expect(screen.getByRole('tab', { name: 'Communications' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      expect(await screen.findByText(body)).toBeVisible()
      cleanup()
    }
  })

  it('filters, and closes a week without losing the others', async () => {
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
    activity = [
      { id: 3, type: 'note_deleted', ...by, data: {} },
      { id: 2, type: 'tags_changed', ...by, data: { added: ['Strong'] }, created_at: daysAgo(40) },
      { id: 1, type: 'note_deleted', ...by, data: {}, created_at: daysAgo(40) },
    ]
    await openLog()
    const week = await screen.findByRole('list', { name: 'This week' })
    expect(within(week).getAllByRole('listitem')).toHaveLength(1)
    const day = screen.getByRole('button', { name: /^\d\d \w{3} \d{4}$/ })
    expect(day).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(day)
    expect(screen.getByText('added the tag')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Notes' }))
    expect(screen.queryByText('added the tag')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Compliance' }))
    expect(screen.getByText('Nothing has happened yet.')).toBeVisible()
  })
})

describe('full view', () => {
  it('fills the window and back, and stays that way for the next candidate and later', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    expect(panel.parentElement).not.toHaveClass('w-full')
    fireEvent.click(screen.getByRole('button', { name: 'Full view' }))
    expect(panel.parentElement).toHaveClass('w-full')

    fireEvent.click(await screen.findByRole('button', { name: 'Next candidate' }))
    const next = await screen.findByRole('dialog', { name: 'Ben Cole' })
    expect(next.parentElement).toHaveClass('w-full')

    act(() => press('Escape'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const again = await openCandidate('Anna Bell')
    expect(again.parentElement).toHaveClass('w-full')
    fireEvent.click(screen.getByRole('button', { name: 'Exit full view' }))
    expect(again.parentElement).not.toHaveClass('w-full')
  })
})

describe('ticking candidates', () => {
  const ticked = () =>
    screen
      .getAllByRole('checkbox', { name: /^Select / })
      .filter((box) => (box as HTMLInputElement).checked)
      .map((box) => box.getAttribute('aria-label'))

  it('Shift-click ticks the run from the last one ticked, without opening anyone', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Anna Bell' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cara Diaz' }), { shiftKey: true })
    expect(ticked()).toEqual(['Select Anna Bell', 'Select Ben Cole', 'Select Cara Diaz'])
    expect(screen.getByText('3 selected')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Clear forgets where the run starts, so the next Shift-click ticks that one alone', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Anna Bell' }))
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cara Diaz' }), { shiftKey: true })
    expect(ticked()).toEqual(['Select Cara Diaz'])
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

describe('grid column menu', () => {
  async function openColumnMenu(): Promise<void> {
    renderPage()
    await screen.findByRole('button', { name: 'Anna Bell' })
    fireEvent.click(screen.getByRole('button', { name: 'Grid view' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Applied column actions' }))
  }

  it('is left off a column with nobody in it', async () => {
    await openColumnMenu()
    expect(screen.queryByRole('button', { name: 'Shortlisted column actions' })).toBeNull()
  })

  it('selects everyone in the column, also those on pages not loaded yet', async () => {
    paged = true
    await openColumnMenu()
    expect(screen.queryByRole('article', { name: 'Cara Diaz' })).toBeNull()
    fireEvent.click(screen.getByRole('option', { name: 'Select all in column' }))
    const bar = await screen.findByRole('region', { name: 'Selected candidates' })
    expect(bar).toHaveTextContent('3 selected')
    expect(screen.getByRole('article', { name: 'Cara Diaz, selected' })).toBeInTheDocument()
  })

  it('writes to everyone in the column, and ticks them', async () => {
    paged = true
    await openColumnMenu()
    fireEvent.click(screen.getByRole('option', { name: 'Email all in column' }))
    expect(await screen.findByLabelText('Subject')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Selected candidates' })).toHaveTextContent(
      '3 selected',
    )
    expect(calls.filter((call) => call.method === 'post')).toHaveLength(0)
  })

  it('offers Export only to someone with the export permission', async () => {
    await openColumnMenu()
    expect(screen.getAllByRole('option').map((row) => row.textContent)).toEqual([
      'Select all in column',
      'Email all in column',
    ])
  })

  describe('Export', () => {
    const me = ROUTES['/hiring/me']
    const { createObjectURL, revokeObjectURL } = URL
    let saved: Blob[] = []
    beforeEach(() => {
      paged = true
      saved = []
      ROUTES['/hiring/me'] = { user_id: 'u1', permissions: ['job.export'] }
      URL.createObjectURL = (file) => {
        saved.push(file as Blob)
        return 'blob:test'
      }
      URL.revokeObjectURL = () => {}
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    })
    afterEach(() => {
      ROUTES['/hiring/me'] = me
      URL.createObjectURL = createObjectURL
      URL.revokeObjectURL = revokeObjectURL
      vi.restoreAllMocks()
    })

    async function exportColumn(): Promise<void> {
      await openColumnMenu()
      fireEvent.click(screen.getByRole('option', { name: 'Export selection' }))
      const dialog = await screen.findByRole('dialog', { name: 'Export Candidates' })
      expect(dialog).toHaveTextContent('3 candidates in Applied')
      expect(calls.some((call) => call.url.endsWith('/export'))).toBe(false)
      fireEvent.click(within(dialog).getByRole('button', { name: 'Export' }))
    }

    it('asks the server for the whole column, and saves the file it makes', async () => {
      await exportColumn()
      expect(await screen.findByText('Selection exported')).toBeInTheDocument()
      const [sent] = calls.filter((call) => call.url === `/jobs/${JOB}/applications/export`)
      expect(sentJson(sent!)).toEqual({ application_ids: ['a1', 'a2', 'a3'], format: 'csv' })
      expect(saved).toHaveLength(1)
      expect(await saved[0]?.text()).toBe('the file')
      // Without this mark Excel reads the accents in names wrongly.
      const start = new Uint8Array(await saved[0]!.arrayBuffer()).slice(0, 3)
      expect([...start]).toEqual([0xef, 0xbb, 0xbf])
    })

    it('saves nothing when the server refuses, and says why', async () => {
      fail = /\/export$/
      await exportColumn()
      expect(await screen.findByText('Export failed')).toBeInTheDocument()
      expect(screen.getByText('Server error')).toBeInTheDocument()
      expect(saved).toHaveLength(0)
    })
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

  it('pin the grid column titles just under that block, at its measured height rounded down', async () => {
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
    expect(titles.style.top).toBe('101px')
  })
})

describe('candidate panel: laid out as Figma 10670:729527', () => {
  it('has the stage counter, Shortcuts and Close in its top bar, and no Expand', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    await waitFor(() => expect(panel).toHaveTextContent('1 of 3 in Applied Stage'))
    expect(within(panel).getByRole('button', { name: 'Shortcuts' })).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Close' })).toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: /expand/i })).toBeNull()
    fireEvent.click(within(panel).getByRole('button', { name: 'Shortcuts' }))
    expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument()
  })

  it("shows phone, email and website as rows, and the profiles as buttons in Figma's order", async () => {
    detailExtra = {
      links: [
        { type: 'github', url: 'https://github.com/anna' },
        { type: 'website', url: 'https://anna.dev' },
        { type: 'linkedin', url: 'https://www.linkedin.com/in/anna' },
        { type: 'twitter', url: 'https://x.com/anna' },
      ],
      answers: [
        {
          question_id: 'q-phone',
          label: 'Phone',
          section: 'profile',
          type: 'phone_number',
          value: '+44 7700 900000',
        },
        // The same site typed into an answer shows once.
        {
          question_id: 'q-site',
          label: 'Website',
          section: 'profile',
          type: 'url',
          value: 'anna.dev',
        },
      ],
    }
    renderPage()
    const panel = await openCandidate('Anna Bell')
    const phone = await within(panel).findByRole('link', { name: '+44 7700 900000' })
    expect(phone).toHaveAttribute('href', 'tel:+447700900000')
    const site = within(panel).getByRole('link', { name: 'https://anna.dev' })
    expect(site).toHaveAttribute('target', '_blank')
    expect(site).toHaveAttribute('rel', 'noopener noreferrer')
    expect(within(panel).queryByRole('link', { name: 'anna.dev' })).toBeNull()
    const profiles = ['LinkedIn', 'X', 'GitHub'].map((name) =>
      within(panel).getByRole('link', { name }),
    )
    expect(profiles.map((link) => link.getAttribute('href'))).toEqual([
      'https://www.linkedin.com/in/anna',
      'https://x.com/anna',
      'https://github.com/anna',
    ])
    // In page order too: LinkedIn, then X, then GitHub.
    expect(
      profiles[0]!.compareDocumentPosition(profiles[1]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      profiles[1]!.compareDocumentPosition(profiles[2]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    for (const link of profiles) expect(link).toHaveAttribute('target', '_blank')
  })

  it('opens the email composer from the email row', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'anna@example.com' }))
    // Figma 10670:730604: email is written in Communications → Emails, not a dialog.
    expect(await within(panel).findByRole('region', { name: 'New mail' })).toBeInTheDocument()
    expect(within(panel).getByRole('tab', { name: /Communications/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(within(panel).getByRole('radio', { name: /Emails/ })).toBeChecked()
  })
})

describe('contact details: Copy on hover (Figma List Item/Button 2336:64713)', () => {
  it('copies the phone, email and website, and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    detailExtra = {
      links: [{ type: 'website', url: 'https://anna.dev' }],
      answers: [
        {
          question_id: 'q-phone',
          label: 'Phone',
          section: 'profile',
          type: 'phone_number',
          value: '+44 7700 900000',
        },
      ],
    }
    renderPage()
    const panel = await openCandidate('Anna Bell')
    // The rows still open what they did: a call, the composer, the site.
    expect(await within(panel).findByRole('link', { name: '+44 7700 900000' })).toHaveAttribute(
      'href',
      'tel:+447700900000',
    )
    expect(within(panel).getByRole('button', { name: 'anna@example.com' })).toBeInTheDocument()

    // No tooltip on the Copy buttons: their tip stuck out past the panel and
    // made it scroll sideways.
    const copy = within(panel).getByRole('button', { name: 'Copy email address' })
    expect(copy.querySelector('[role="tooltip"]')).toBeNull()
    expect(copy.querySelector('[data-copied="false"]')).not.toBeNull()
    fireEvent.click(copy)
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('anna@example.com'))
    expect(await screen.findByText('Email address copied')).toBeInTheDocument()
    // The icon turns into a tick, then back.
    expect(copy.querySelector('[data-copied="true"]')).not.toBeNull()
    await waitFor(() => expect(copy.querySelector('[data-copied="false"]')).not.toBeNull(), {
      timeout: 2500,
    })
    // Copying doesn't also open the composer under it.
    expect(within(panel).queryByRole('region', { name: 'New mail' })).toBeNull()

    fireEvent.click(within(panel).getByRole('button', { name: 'Copy phone number' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('+44 7700 900000'))
    fireEvent.click(within(panel).getByRole('button', { name: 'Copy link' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('https://anna.dev'))
  })
})

describe('candidate panel while scrolled (Figma 10670:730369)', () => {
  it('shows the name in the action bar once it has scrolled away', async () => {
    const observers: Array<{ callback: IntersectionObserverCallback; targets: Element[] }> = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        targets: Element[] = []
        constructor(public callback: IntersectionObserverCallback) {
          observers.push(this)
        }
        observe(target: Element): void {
          this.targets.push(target)
        }
        unobserve(): void {}
        disconnect(): void {}
        takeRecords(): IntersectionObserverEntry[] {
          return []
        }
      },
    )
    renderPage()
    const panel = await openCandidate('Anna Bell')
    expect(within(panel).queryByTestId('panel-bar-name')).toBeNull()
    const watcher = observers.find((item) => item.targets.some((t) => t.tagName === 'H2'))!
    const scrolled = (top: number, isIntersecting: boolean) =>
      act(() =>
        watcher.callback(
          [
            {
              isIntersecting,
              boundingClientRect: { top } as DOMRectReadOnly,
              rootBounds: { top: 100 } as DOMRectReadOnly,
            } as IntersectionObserverEntry,
          ],
          {} as IntersectionObserver,
        ),
      )
    scrolled(40, false)
    expect(within(panel).getByTestId('panel-bar-name')).toHaveTextContent('Anna Bell')
    scrolled(140, true)
    expect(within(panel).queryByTestId('panel-bar-name')).toBeNull()
  })
})

describe('the Parsed resume (Figma 10670:730212, mocked: not in the API yet)', () => {
  const pdf = { files: [{ id: 'f1', filename: 'CV.pdf', content_type: 'application/pdf' }] }

  async function openParsed(): Promise<HTMLElement> {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('radio', { name: 'Parsed' }))
    return panel
  }

  it('reads out the summary, roles, tenure, education and skills', async () => {
    detailExtra = pdf
    jobExtra = { skills: [{ name: 'Prototyping' }, { name: 'user research' }, { name: 'SQL' }] }
    parsedResume = {
      summary: 'Product designer who likes research.',
      experience: [
        {
          title: 'Product Designer',
          company: 'Ingoude Company',
          company_url: 'https://ingoude.example.test',
          start: '2022-01',
          end: '2024-06',
          highlights: ['Designed things', 'Ran tests'],
        },
        { title: 'UI/UX Designer', company: 'Paucek & Lage', start: '2020-01', end: '2022-01' },
      ],
      education: [
        {
          degree: 'Bachelor of Design',
          school: 'Really Great College',
          start_year: 2016,
          end_year: 2020,
          details: ['Grade: 4.5/5'],
        },
      ],
      skills: ['Creative', 'User research', 'Prototyping', 'A', 'B', 'C', 'D', 'E', 'F'],
      languages: ['English'],
    }
    const panel = await openParsed()
    expect(await within(panel).findByText('Product designer who likes research.')).toBeVisible()
    expect(within(panel).getByText('Jan 2022 - Jun 2024 (2 years 5 months)')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Ingoude Company' })).toHaveAttribute(
      'href',
      'https://ingoude.example.test',
    )
    // Without a link the place is plain text.
    expect(within(panel).getByText('Paucek & Lage').closest('a, button')).toBeNull()
    // Two roles of 29 and 24 months, back to back.
    expect(within(panel).getByText('Average tenure').nextElementSibling).toHaveTextContent(
      '2 yrs 3 mos',
    )
    expect(within(panel).getByText('Current tenure').nextElementSibling).toHaveTextContent('—')
    expect(within(panel).getByText('Total experience').nextElementSibling).toHaveTextContent(
      '4 yrs 5 mos',
    )
    expect(within(panel).getByText('2016 - 2020')).toBeInTheDocument()
    expect(within(panel).getByText('Grade: 4.5/5')).toBeInTheDocument()
    expect(within(panel).getByText('(2 of 3 job Keyword matched)')).toBeInTheDocument()
    expect(within(panel).getByLabelText('User research, matches the job')).toBeInTheDocument()
    expect(within(panel).queryByLabelText('Creative, matches the job')).toBeNull()
    // Seven show; the rest wait behind "+2 more…".
    expect(within(panel).queryByText('E')).toBeNull()
    fireEvent.click(within(panel).getByRole('button', { name: '+2 more…' }))
    expect(within(panel).getByText('F')).toBeInTheDocument()
    expect(within(panel).getByText('(1)')).toBeInTheDocument()
  })

  it('keeps its room and the drawn pages when the view is switched', async () => {
    detailExtra = pdf
    const panel = await openParsed()
    const pane = (name: string) => panel.querySelector(`[data-resume-pane="${name}"]`)
    const original = pane('original')
    // jsdom has no layout: the class is what stops the panel scrolling back.
    expect(original?.closest('section')).toHaveClass('min-h-dvh')
    expect(original).toHaveClass('invisible', 'opacity-0', 'absolute')
    expect(pane('parsed')).toHaveClass('opacity-100', 'transition-[opacity,visibility]')
    const parsed = pane('parsed')
    fireEvent.click(within(panel).getByRole('radio', { name: 'Original' }))
    expect(pane('original')).toBe(original)
    expect(pane('parsed')).toBe(parsed)
    expect(original).toHaveClass('opacity-100', 'transition-[opacity,visibility]')
    expect(original).not.toHaveClass('invisible')
    expect(parsed).toHaveClass('invisible', 'opacity-0')
  })

  it('switches the view at once from the keyboard', async () => {
    detailExtra = pdf
    renderPage()
    const panel = await openCandidate('Anna Bell')
    const original = await within(panel).findByRole('radio', { name: 'Original' })
    fireEvent.keyDown(original, { key: 'ArrowRight' })
    const parsed = panel.querySelector('[data-resume-pane="parsed"]')
    expect(parsed).toHaveClass('opacity-100', 'transition-none')
  })

  it("says there's no parsed version where the API has none", async () => {
    detailExtra = pdf
    const panel = await openParsed()
    expect(
      await within(panel).findByText("There's no parsed version of this resume yet."),
    ).toBeInTheDocument()
  })
})

describe('the Emails tab (Figma 10670:730604)', () => {
  const email = (id: string, subject: string, sentAt: string, extra = {}) => ({
    id,
    subject,
    body: `Body of ${id}`,
    status: 'sent',
    sender_id: 'u1',
    sent_at: sentAt,
    created_at: sentAt,
    attachments: [],
    ...extra,
  })

  async function openEmails(): Promise<HTMLElement> {
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(within(panel).getByRole('tab', { name: /Communications/ }))
    return panel
  }

  it("starts with Figma's first-time state, and Send email writes in the tab", async () => {
    renderPage()
    const panel = await openEmails()
    expect(await within(panel).findByText('No emails yet')).toBeInTheDocument()
    expect(
      within(panel).getByText('Emails you send and receive will show here.'),
    ).toBeInTheDocument()
    fireEvent.click(within(panel).getByRole('button', { name: 'Send email' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    // The email being written is a loading row in the thread list, as Figma draws it.
    expect(within(panel).getByRole('button', { name: 'New mail' })).toBeInTheDocument()
    expect(within(composer).getByText('Anna Bell')).toBeInTheDocument()
  })

  it('sends what is written and closes the draft', async () => {
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'Send email' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    const send = within(composer).getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    fireEvent.change(within(composer).getByRole('textbox', { name: 'Subject' }), {
      target: { value: 'Hello' },
    })
    typeMessage(within(composer).getByRole('textbox', { name: 'Message' }), 'Hi Anna')
    fireEvent.click(send)
    expect(await screen.findByText('Email to Anna Bell is on its way')).toBeInTheDocument()
    const posted = calls.find((call) => call.method === 'post' && call.url.endsWith('/emails'))
    expect(sentJson(posted!)).toEqual({ subject: 'Hello', body: 'Hi Anna' })
    await waitFor(() =>
      expect(within(panel).queryByRole('region', { name: 'New mail' })).toBeNull(),
    )
  })

  it("has Figma's header buttons, subject placeholder and Signature (12807:184134)", async () => {
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'Send email' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    // First time: Pop out and Minimise, even with no thread to cover.
    expect(within(composer).getByRole('button', { name: 'Pop out' })).toBeInTheDocument()
    expect(within(composer).getByRole('button', { name: 'Minimise' })).toBeInTheDocument()
    // Empty, the field says "Subject…"; the label is written in once there is a subject.
    const subject = within(composer).getByRole('textbox', { name: 'Subject' })
    expect(subject).toHaveAttribute('placeholder', 'Subject…')
    expect(within(composer).queryByText('Subject:')).toBeNull()
    fireEvent.change(subject, { target: { value: 'Hello' } })
    expect(within(composer).getByText('Subject:')).toBeInTheDocument()
    // With no signatures in the API (staging), it adds the templates' sign-off, once.
    const signatures = within(composer).getByRole('button', { name: 'Signature' })
    expect(signatures).toBeEnabled()
    fireEvent.click(signatures)
    fireEvent.click(signatures)
    const message = within(composer).getByRole('textbox', { name: 'Message' })
    expect(message.querySelectorAll('[data-token="{{sender_name}}"]')).toHaveLength(1)
    expect(message).toHaveTextContent('Best,')
  })

  it("closed, it has Figma's Open and Close, and Close drops the draft", async () => {
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'Send email' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    fireEvent.click(within(composer).getByRole('button', { name: 'Minimise' }))
    expect(within(composer).queryByRole('button', { name: 'Minimise' })).toBeNull()
    fireEvent.click(within(composer).getByRole('button', { name: 'Open new mail' }))
    fireEvent.click(within(composer).getByRole('button', { name: 'Minimise' }))
    fireEvent.click(within(composer).getByRole('button', { name: 'Close new mail' }))
    await waitFor(() =>
      expect(within(panel).queryByRole('region', { name: 'New mail' })).toBeNull(),
    )
  })

  it('stays minimised over another thread, and opens back in its own place', async () => {
    emails = [email('m1', 'Follow up mail', '2026-12-01T09:00:00Z')]
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'New email' }))
    let composer = await within(panel).findByRole('region', { name: 'New mail' })
    fireEvent.click(within(composer).getByRole('button', { name: 'Minimise' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Follow up mail' }))
    composer = within(panel).getByRole('region', { name: 'New mail' })
    // Still minimised while the thread shows.
    expect(within(composer).queryByRole('button', { name: 'Minimise' })).toBeNull()
    expect(within(panel).getByRole('heading', { name: 'Follow up mail' })).toBeInTheDocument()
    fireEvent.click(within(composer).getByRole('button', { name: 'Open new mail' }))
    composer = within(panel).getByRole('region', { name: 'New mail' })
    // Back in the tab, not popped out over the thread.
    expect(within(composer).getByRole('button', { name: 'Pop out' })).toBeInTheDocument()
    expect(within(panel).queryByRole('heading', { name: 'Follow up mail' })).toBeNull()
  })

  it('pops out over the new mail, not a thread, and a thread minimises it', async () => {
    emails = [email('m1', 'Follow up mail', '2026-12-01T09:00:00Z')]
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'New email' }))
    const composer = () => within(panel).getByRole('region', { name: 'New mail' })
    const subject = () => within(composer()).getByRole('textbox', { name: 'Subject' })
    fireEvent.change(subject(), { target: { value: 'Hello' } })
    fireEvent.click(within(composer()).getByRole('button', { name: 'Pop out' }))
    expect(subject()).toHaveValue('Hello')
    expect(within(panel).queryByRole('heading', { name: 'Follow up mail' })).toBeNull()
    const row = within(panel).getByRole('button', { name: 'New mail' })
    expect(row).toHaveAttribute('aria-current', 'page')
    // Reading a thread puts it away; its row brings it back, as it was written.
    fireEvent.click(within(panel).getByRole('button', { name: 'Follow up mail' }))
    expect(within(panel).getByRole('heading', { name: 'Follow up mail' })).toBeInTheDocument()
    expect(within(composer()).getByRole('button', { name: 'Open new mail' })).toBeInTheDocument()
    fireEvent.click(row)
    expect(within(panel).queryByRole('heading', { name: 'Follow up mail' })).toBeNull()
    expect(subject()).toHaveValue('Hello')
  })

  it('starts from one of the first four templates, with an Undo', async () => {
    templates = [
      {
        id: 'et1',
        name: 'Interview invite',
        subject: 'Interview for {{job_title}}',
        body: 'Hi {{first_name}}',
      },
    ]
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'Send email' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    fireEvent.click(await within(composer).findByRole('button', { name: 'Interview invite' }))
    // The subject is a plain field: what is known is filled in.
    expect(within(composer).getByRole('textbox', { name: 'Subject' })).toHaveValue(
      'Interview for Designer',
    )
    // The message keeps the variable, drawn as Figma's Resolved chip.
    const message = within(composer).getByRole('textbox', { name: 'Message' })
    expect(message).toHaveTextContent('Hi Anna')
    expect(message.querySelector('[data-token="{{first_name}}"]')).toHaveAttribute(
      'data-status',
      'resolved',
    )
    expect(await screen.findByText('Template applied')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(message).toHaveTextContent(''))
    expect(within(composer).getByRole('textbox', { name: 'Subject' })).toHaveValue('')
  })

  it('stops sending until a variable that needs input has one (Figma 10670:731847)', async () => {
    templates = [
      {
        id: 'et1',
        name: 'Interview invite',
        subject: 'Interview',
        body: 'Hi {{first_name}}, pick a time: {{booking_link}}\n{{sender_title}}',
      },
    ]
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'Send email' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    fireEvent.click(await within(composer).findByRole('button', { name: 'Interview invite' }))
    const send = within(composer).getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    expect(within(composer).getByRole('alert')).toHaveTextContent(
      'Add a booking link so the candidate can pick a time.',
    )

    const message = within(composer).getByRole('textbox', { name: 'Message' })
    const chip = message.querySelector<HTMLElement>('[data-token="{{booking_link}}"]')!
    expect(chip).toHaveAttribute('data-status', 'input')
    fireEvent.click(chip)
    let popover = await screen.findByRole('dialog', { name: 'Add input for booking_link' })
    await waitFor(() => expect(within(popover).getByRole('textbox')).toHaveFocus())
    // Saved empty, it is still missing, and typing goes on in the message.
    fireEvent.click(within(popover).getByRole('button', { name: 'Save' }))
    expect(message).toHaveFocus()
    expect(send).toBeDisabled()

    fireEvent.click(message.querySelector('[data-status="input"]')!)
    popover = await screen.findByRole('dialog', { name: 'Add input for booking_link' })
    fireEvent.change(within(popover).getByRole('textbox', { name: 'Add input' }), {
      target: { value: 'https://cal.com/anna' },
    })
    fireEvent.click(within(popover).getByRole('button', { name: 'Save' }))

    // What is left is the sender's job title, which is just left out.
    await waitFor(() => expect(send).toBeEnabled())
    expect(within(composer).getByRole('status')).toHaveTextContent(
      'Your job title is missing. It will be left out.',
    )
    fireEvent.click(send)
    await screen.findByText('Email to Anna Bell is on its way')
    const posted = calls.find((call) => call.method === 'post' && call.url.endsWith('/emails'))
    expect(sentJson(posted!)).toEqual({
      subject: 'Interview',
      body: 'Hi Anna, pick a time: https://cal.com/anna',
      template_id: 'et1',
    })
  })

  it("asks for a template's name and stages before saving it (Figma 10670:733053)", async () => {
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'Send email' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    typeMessage(within(composer).getByRole('textbox', { name: 'Message' }), 'Hello there')
    fireEvent.click(within(composer).getByRole('button', { name: 'Templates' }))
    fireEvent.click(await screen.findByRole('option', { name: /Save as template/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Save as template' })
    expect(
      within(dialog).getByText('Saves subject and body. Signature isn’t included.'),
    ).toBeVisible()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save template' }))
    expect(within(dialog).getByText('Enter a template name')).toBeInTheDocument()
    expect(within(dialog).getByText('Select stages where this template can be used')).toBeVisible()
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Template name' }), {
      target: { value: 'x'.repeat(51) },
    })
    expect(within(dialog).getByText('Character limit exceeded')).toBeInTheDocument()

    // Leaving with something filled in asks first.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    const discard = await screen.findByRole('dialog', { name: 'Discard template?' })
    fireEvent.click(within(discard).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /template/i })).toBeNull())
    expect(
      calls.some((call) => call.method === 'post' && call.url === '/hiring/email-templates'),
    ).toBe(false)
  })

  it('lists one thread per subject, newest first, with its newest email open', async () => {
    emails = [
      email('m1', 'Follow up mail', '2026-12-01T09:00:00Z'),
      email('m2', 'Case study update', '2026-12-02T09:00:00Z'),
      email('m3', 'Re: Follow up mail', '2026-12-03T09:00:00Z'),
    ]
    renderPage()
    const panel = await openEmails()
    const list = await within(panel).findByRole('list', { name: 'Email threads' })
    expect(
      within(list)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['Follow up mail', 'Case study update'])
    const thread = within(panel).getByRole('list', { name: 'Emails about Follow up mail' })
    expect(within(thread).getByText('Body of m3')).toBeInTheDocument()
    expect(within(thread).queryByText('Body of m1')).toBeNull()
    fireEvent.click(within(list).getByRole('button', { name: 'Case study update' }))
    expect(within(panel).getByText('Body of m2')).toBeInTheDocument()
  })

  it('opens and closes an email from anywhere on its header, or its arrow', async () => {
    emails = [email('m1', 'Follow up mail', '2026-12-01T09:00:00Z')]
    renderPage()
    const panel = await openEmails()
    const thread = await within(panel).findByRole('list', { name: 'Emails about Follow up mail' })
    expect(within(thread).getByText('Body of m1')).toBeInTheDocument()
    fireEvent.click(within(thread).getByText('To:'))
    expect(within(thread).queryByText('Body of m1')).toBeNull()
    // The arrow sits inside the header: one click must still toggle once.
    fireEvent.click(within(thread).getByRole('button', { name: 'Open Follow up mail' }))
    expect(within(thread).getByText('Body of m1')).toBeInTheDocument()
    // Reading the message doesn't close it.
    fireEvent.click(within(thread).getByText('Body of m1'))
    expect(within(thread).getByText('Body of m1')).toBeInTheDocument()
  })

  it('replies under the thread with "Re:" and no subject field', async () => {
    emails = [email('m1', 'Follow up mail', '2026-12-01T09:00:00Z')]
    renderPage()
    const panel = await openEmails()
    fireEvent.click(await within(panel).findByRole('button', { name: 'Reply' }))
    const composer = await within(panel).findByRole('region', { name: 'Reply' })
    expect(within(composer).queryByRole('textbox', { name: 'Subject' })).toBeNull()
    typeMessage(within(composer).getByRole('textbox', { name: 'Message' }), 'Thanks')
    fireEvent.click(within(composer).getByRole('button', { name: 'Send' }))
    await screen.findByText('Email to Anna Bell is on its way')
    const posted = calls.find((call) => call.method === 'post' && call.url.endsWith('/emails'))
    expect(sentJson(posted!)).toEqual({ subject: 'Re: Follow up mail', body: 'Thanks' })
  })

  it("shows a failed email as Figma's Error status", async () => {
    emails = [email('m1', 'Follow up mail', '2026-12-01T09:00:00Z', { status: 'failed' })]
    renderPage()
    const panel = await openEmails()
    expect(await within(panel).findByText('Could not be sent')).toBeInTheDocument()
  })
})

describe('connecting a mailbox first (Figma 11311:249555, mocked: not in the API yet)', () => {
  const notConnected = { provider: '', email: '', mail: false, calendar: false }

  it('asks to connect before the first email, then opens the email with "Google connected"', async () => {
    mailbox = { ...notConnected }
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'Mail' }))
    const connect = await screen.findByRole('dialog', { name: 'Connect email and calendar' })
    expect(within(connect).getByText('OpenHR never read your inbox.')).toBeInTheDocument()
    fireEvent.click(within(connect).getByRole('button', { name: 'Connect Google' }))

    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    // Their own mailbox can copy people in (Figma's "with CC and Bcc"),
    // behind one button until they want to.
    expect(within(composer).queryByRole('combobox', { name: 'Cc recipients' })).toBeNull()
    fireEvent.click(within(composer).getByRole('button', { name: 'Add Cc or Bcc' }))
    expect(within(composer).getByRole('combobox', { name: 'Cc recipients' })).toHaveFocus()
    expect(within(composer).getByRole('combobox', { name: 'Bcc recipients' })).toBeInTheDocument()
    expect(within(composer).queryByRole('button', { name: 'Add Cc or Bcc' })).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'Connect email and calendar' })).toBeNull()
    expect(await screen.findByText('Google connected')).toBeInTheDocument()
    expect(screen.getByText('Connected as me@example.com')).toBeInTheDocument()
    const posted = calls.find((call) => call.method === 'post' && call.url === '/hiring/mailbox')
    expect(sentJson(posted!)).toEqual({ provider: 'google' })
  })

  it('turns a Cc address red only once they try to add it, not while typing', async () => {
    mailbox = { ...notConnected }
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'Mail' }))
    const connect = await screen.findByRole('dialog', { name: 'Connect email and calendar' })
    fireEvent.click(within(connect).getByRole('button', { name: 'Connect Google' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    fireEvent.click(within(composer).getByRole('button', { name: 'Add Cc or Bcc' }))
    const cc = within(composer).getByRole('combobox', { name: 'Cc recipients' })

    fireEvent.change(cc, { target: { value: 'jo@examplecom' } })
    expect(cc).not.toHaveAttribute('aria-invalid')
    fireEvent.blur(cc)
    expect(cc).toHaveAttribute('aria-invalid', 'true')
    fireEvent.change(cc, { target: { value: 'jo@example.com' } })
    expect(cc).not.toHaveAttribute('aria-invalid')
  })

  it('keeps the dialog open to try again when the connection fails', async () => {
    mailbox = { ...notConnected }
    mailboxOutcome = 'fail'
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'Mail' }))
    const connect = await screen.findByRole('dialog', { name: 'Connect email and calendar' })
    fireEvent.click(within(connect).getByRole('button', { name: 'Connect Microsoft' }))

    expect(await screen.findByText('Couldn’t connect to Microsoft.')).toBeInTheDocument()
    expect(
      screen.getByText('Try again to email candidates and schedule interviews.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Connect email and calendar' })).toBeInTheDocument()
  })

  it('says when calendar access was not granted, with Undo and Try again', async () => {
    mailbox = { ...notConnected }
    mailboxOutcome = 'partial'
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'Schedule event' }))
    const connect = await screen.findByRole('dialog', { name: 'Connect email and calendar' })
    fireEvent.click(within(connect).getByRole('button', { name: 'Connect Google' }))

    expect(await screen.findByText('Calendar access wasn’t granted.')).toBeInTheDocument()
    expect(screen.getByText('Reconnect to schedule interviews.')).toBeInTheDocument()
    // No interview can be planned without the calendar, so nothing else opens.
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Connect email and calendar' })).toBeNull(),
    )
    mailboxOutcome = 'ok'
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Google connected')).toBeInTheDocument()
    expect(
      calls.filter((call) => call.method === 'post' && call.url === '/hiring/mailbox'),
    ).toHaveLength(2)
  })

  it('takes the connection back with Undo', async () => {
    mailbox = { ...notConnected }
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'Mail' }))
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Connect email and calendar' })).getByRole(
        'button',
        { name: 'Connect Google' },
      ),
    )
    await screen.findByText('Google connected')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() =>
      expect(calls.some((call) => call.method === 'delete' && call.url === '/hiring/mailbox')).toBe(
        true,
      ),
    )
  })

  it('writes straight away where the API has no mailboxes yet (staging)', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'Mail' }))
    const composer = await within(panel).findByRole('region', { name: 'New mail' })
    expect(screen.queryByRole('dialog', { name: 'Connect email and calendar' })).toBeNull()
    // Open HR's own sending has one recipient, so there is nobody to copy in.
    expect(within(composer).queryByRole('textbox', { name: 'Cc recipients' })).toBeNull()
  })
})

describe('the Team picker', () => {
  afterEach(() => {
    ROUTES['/hiring/people'] = []
  })

  it('saves the team, and the jobs lists fetch again, since they show it as Managed by', async () => {
    ROUTES['/hiring/people'] = [{ user_id: 'u2', name: 'Bob Okafor' }]
    const client = renderPage()
    // A jobs list already in the cache, as after visiting the jobs page.
    client.setQueryData(['jobs', 'list', {}], [])
    fireEvent.click(await screen.findByRole('button', { name: /^Team: .*Change team$/ }))
    fireEvent.click(await screen.findByRole('option', { name: /Bob Okafor/ }))
    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'put' && call.url === `/jobs/${JOB}/members`),
      ).toBe(true),
    )
    await waitFor(() =>
      expect(client.getQueryState(['jobs', 'list', {}])?.isInvalidated).toBe(true),
    )
  })
})

// Every change to a candidate can be undone (the user's call, 30 Dec).
describe('Undo of what is done to a candidate', () => {
  const undo = () => fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  const writes = (url: RegExp) =>
    calls.filter((call) => call.method !== 'get' && url.test(call.url)).map((call) => call.method)

  it('following and unfollowing', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(await screen.findByRole('button', { name: 'Follow' }))
    await screen.findByText('Following Anna')
    undo()
    await screen.findByRole('button', { name: 'Follow' })
    await waitFor(() => expect(writes(/a1\/follow$/)).toEqual(['put', 'delete']))
  })

  it('a star', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'Star' }))
    await screen.findByText('Starred Anna')
    undo()
    expect(await within(panel).findByRole('button', { name: 'Star' })).toBeInTheDocument()
  })

  it('a tag', async () => {
    renderPage()
    await openCandidate('Anna Bell')
    fireEvent.click(await screen.findByRole('button', { name: 'Add tag' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Strong' }))
    await waitFor(() => expect(writes(/a1\/tags$/)).toHaveLength(1))
    expect(screen.queryByText('Strong added to Anna')).toBeNull()
    // Once the list closes, so it never covers it.
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await screen.findByText('Strong added to Anna')
    undo()
    await waitFor(() => expect(writes(/a1\/tags$/)).toHaveLength(2))
    const last = calls.findLast((call) => call.method === 'put')!
    expect(sentJson<{ tag_ids: string[] }>(last).tag_ids).toEqual([])
  })

  it('a group: only those who changed go back', async () => {
    window.localStorage.setItem('openhr.starred.u1', JSON.stringify(['a1']))
    renderPage()
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Select Anna Bell' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Ben Cole' }))
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
    fireEvent.click(await screen.findByRole('option', { name: /Star/ }))
    await screen.findByText('Starred 2 candidates')
    undo()
    expect(JSON.parse(window.localStorage.getItem('openhr.starred.u1')!)).toEqual(['a1'])
  })

  it('a scheduled group email: it is stopped, and opens again as it was written', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Select Anna Bell' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Ben Cole' }))
    fireEvent.click(screen.getByRole('button', { name: 'Email' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'Subject' }), {
      target: { value: 'Hello' },
    })
    typeMessage(screen.getByRole('textbox', { name: 'Message' }), 'See you soon')
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }))
    fireEvent.click(screen.getByRole('option', { name: /^Tomorrow morning/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Schedule 2 emails' }))
    await screen.findByText(/^2 emails scheduled for/)
    expect(screen.queryByRole('textbox', { name: 'Subject' })).toBeNull()
    undo()
    expect(await screen.findByRole('textbox', { name: 'Subject' })).toHaveValue('Hello')
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveTextContent('See you soon')
    expect(screen.getByRole('button', { name: 'Schedule 2 emails' })).toBeEnabled()
    expect(writes(/\/emails\/m-new$/)).toEqual(['delete', 'delete'])
  })

  it('a scheduled email to one candidate, the same way', async () => {
    renderPage()
    const panel = await openCandidate('Anna Bell')
    fireEvent.click(await within(panel).findByRole('button', { name: 'Mail' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'Subject' }), {
      target: { value: 'Hello' },
    })
    typeMessage(screen.getByRole('textbox', { name: 'Message' }), 'See you soon')
    fireEvent.click(screen.getByRole('button', { name: 'Schedule' }))
    fireEvent.click(screen.getByRole('option', { name: /^Tomorrow morning/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Send later' }))
    await screen.findByText(/^Email to Anna Bell scheduled for/)
    undo()
    expect(await screen.findByRole('textbox', { name: 'Subject' })).toHaveValue('Hello')
    expect(writes(/\/emails\/m-new$/)).toEqual(['delete'])
  })
})
