import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApplicationsView } from '@/components/applications/applications-view'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/job1',
  useSearchParams: () => new URLSearchParams(),
}))

// Every key in the Keyboard shortcuts dialog (Figma 11311:249740) does what it says.
const JOB = 'job1'
const STAGES = ['applied', 'shortlisted', 'interview', 'offer', 'hired', 'disqualified'].map(
  (kind, i) => ({ id: `s${i + 1}`, key: kind, name: kind[0]!.toUpperCase() + kind.slice(1), kind }),
)
let stageId = 's1'
let calls: FakeRequest[] = []
const rows = () =>
  ['Anna Bell', 'Ben Cole', 'Cara Diaz'].map((name, i) => ({
    id: `a${i + 1}`,
    name,
    email: `${i}@example.com`,
    status: stageId === 's1' ? 'received' : 'in_review',
    stage_id: stageId,
    submitted_at: `2026-12-0${3 - i}T10:00:00Z`,
  }))

function reply({ url, method }: FakeRequest): unknown {
  if (url === '/hiring/me') return { user_id: 'u1', permissions: [] }
  if (url === `/jobs/${JOB}`) {
    return { id: JOB, title: 'Designer', created_by: 'u1', status: 'open' }
  }
  if (url === `/jobs/${JOB}/stages`) return STAGES
  if (url === '/hiring/applicant-settings') return { send_status_emails: false }
  if (url === `/jobs/${JOB}/applications`)
    return { items: rows(), counts: {}, stage_counts: { [stageId]: 3 } }
  const one = rows().find((row) => url === `/jobs/${JOB}/applications/${row.id}`)
  if (one && method === 'get') return { ...one, can_decide: true, tags: [] }
  if (url.endsWith('/activity')) return { items: [] }
  return []
}

beforeEach(() => {
  stageId = 's1'
  window.localStorage.clear()
  window.sessionStorage.clear()
  calls = fakeFetch(async (request) => {
    if (/parsed-resume|signatures|mailbox/.test(request.url))
      return json({ error: { code: 'NOT_FOUND' } }, 404)
    return json({ data: reply(request) })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function open(name: string): Promise<HTMLElement> {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ApplicationsView jobId={JOB} />
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('button', { name }))
  const panel = await screen.findByRole('dialog', { name })
  await waitFor(() => expect(within(panel).getByRole('button', { name: 'Move to' })).toBeEnabled())
  return panel
}
/** Presses a key where focus is; false when its letter was kept from being typed. */
function press(key: string, options: KeyboardEventInit = {}): boolean {
  const code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key
  return fireEvent.keyDown(document.activeElement ?? document.body, { key, code, ...options })
}
const moves = () => calls.filter((call) => call.method !== 'get' && /stage/.test(call.url))
const noteField = () => screen.findByRole('textbox', { name: 'Add a note or comment' })

describe('not typing', () => {
  it.each([
    ['k', 'Cara Diaz'],
    ['ArrowRight', 'Cara Diaz'],
    ['j', 'Anna Bell'],
    ['ArrowLeft', 'Anna Bell'],
  ])('%s opens %s', async (key, name) => {
    await open('Ben Cole')
    press(key)
    expect(await screen.findByRole('dialog', { name })).toBeInTheDocument()
  })

  it('A shortlists, once however long it is held', async () => {
    await open('Anna Bell')
    press('a')
    press('a', { repeat: true })
    await waitFor(() => expect(moves()).toHaveLength(1))
    expect(sentJson(moves()[0]!)).toMatchObject({ stage_id: 's2' })
  })

  it('A asks about the invite before Interview, and its dialog keeps the keys', async () => {
    stageId = 's2'
    await open('Anna Bell')
    press('a')
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2))
    press('k')
    expect(screen.getByRole('dialog', { name: 'Anna Bell' })).toBeInTheDocument()
    expect(moves()).toHaveLength(0)
  })

  it('A never hires: it says where to', async () => {
    stageId = 's4'
    await open('Anna Bell')
    press('a')
    expect(await screen.findByText('To hire someone, use Move to')).toBeInTheDocument()
    expect(moves()).toHaveLength(0)
  })

  it('D opens Disqualify, and the letters stop there until it closes', async () => {
    const panel = await open('Anna Bell')
    press('d')
    const button = within(panel).getAllByRole('button', { name: 'Disqualify' })[0]!
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveFocus()
    press('k')
    expect(screen.getByRole('dialog', { name: 'Anna Bell' })).toBeInTheDocument()
  })

  it('N puts the caret in a new note without typing the n, and again when it is open', async () => {
    const panel = await open('Anna Bell')
    expect(press('n')).toBe(false)
    const field = await noteField()
    await waitFor(() => expect(field).toHaveFocus())
    expect(field).toHaveValue('')
    panel.focus()
    press('n')
    await waitFor(() => expect(field).toHaveFocus())
  })
})

describe('while typing', () => {
  async function typing(): Promise<HTMLElement> {
    await open('Anna Bell')
    press('n')
    const field = await noteField()
    await waitFor(() => expect(field).toHaveFocus())
    return field
  }

  it('leaves plain letters to the field', async () => {
    const field = await typing()
    for (const key of ['j', 'a', 'd', 'n', 'ArrowRight']) expect(press(key)).toBe(true)
    expect(field).toHaveFocus()
    expect(moves()).toHaveLength(0)
  })

  it('⌥ + A shortlists, and types nothing', async () => {
    await typing()
    expect(press('å', { altKey: true, code: 'KeyA' })).toBe(false)
    await waitFor(() => expect(moves()).toHaveLength(1))
  })

  it('⌥ + K opens the next candidate, and types nothing', async () => {
    await typing()
    expect(press('˚', { altKey: true, code: 'KeyK' })).toBe(false)
    expect(await screen.findByRole('dialog', { name: 'Ben Cole' })).toBeInTheDocument()
  })

  it('Esc leaves the field, then D disqualifies', async () => {
    const field = await typing()
    press('Escape')
    expect(field).not.toHaveFocus()
    // Held a moment too long, it doesn't close the panel.
    press('Escape', { repeat: true })
    const panel = screen.getByRole('dialog', { name: 'Anna Bell' })
    press('d')
    expect(within(panel).getAllByRole('button', { name: 'Disqualify' })[0]).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it.each(['metaKey', 'ctrlKey'])('%s + Enter posts the note', async (modifier) => {
    const field = await typing()
    fireEvent.change(field, { target: { value: 'Strong' } })
    press('Enter', { [modifier]: true })
    await waitFor(() =>
      expect(calls.some((call) => call.method === 'post' && /notes$/.test(call.url))).toBe(true),
    )
  })
})

describe('the Keyboard shortcuts dialog', () => {
  const dialog = () => screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })

  it('opens and closes with ⌘ + /, and its keys work from it', async () => {
    await open('Anna Bell')
    press('/', { metaKey: true })
    expect(dialog()).toBeInTheDocument()
    press('/', { ctrlKey: true })
    expect(dialog()).toBeNull()
    press('/', { metaKey: true })
    press('k')
    expect(await screen.findByRole('dialog', { name: 'Ben Cole' })).toBeInTheDocument()
    expect(dialog()).toBeNull()
  })

  it('lists K as next and J as previous', async () => {
    await open('Anna Bell')
    press('/', { metaKey: true })
    const keys = [...dialog()!.querySelectorAll('kbd')].map((key) => key.textContent)
    expect(keys.slice(0, 8)).toEqual(['K', '', 'Alt/⌥', 'K', 'J', '', 'Alt/⌥', 'J'])
  })

  it('names the columns once, with a line after every row but the last', async () => {
    await open('Anna Bell')
    press('/', { metaKey: true })
    expect(within(dialog()!).getAllByText('Not typing')).toHaveLength(1)
    expect(dialog()!.querySelectorAll('line')).toHaveLength(6)
  })
})
