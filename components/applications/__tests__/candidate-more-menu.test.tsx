import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApplicationsView } from '@/components/applications/applications-view'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'
import { candidateLink, withoutCandidate } from '@/lib/applications/candidate-link'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/job1',
  useSearchParams: () => new URLSearchParams(),
}))

// The panel's ··· menu (the user's rows, 31 Dec; not in Figma).
const JOB = 'job1'
const APP = `/jobs/${JOB}/applications/a1`
const ALL = { can_edit: true, can_change_job: true, can_delete: true }

let can: Record<string, boolean>
let permissions: string[]
let offers: unknown[]
let person: { name: string; email: string; phone: string }
let calls: FakeRequest[]
let status: string

const app = () => ({
  id: 'a1',
  name: person.name,
  email: person.email,
  status,
  stage_id: 's1',
})

function reply(request: FakeRequest): unknown {
  const { url, method } = request
  if (url === '/hiring/me') return { user_id: 'u1', permissions }
  if (url === `/jobs/${JOB}`) return { id: JOB, title: 'Designer', created_by: 'u1' }
  if (url === '/jobs')
    return [
      { id: JOB, title: 'Designer', status: 'published' },
      { id: 'job2', title: 'Data Analyst', status: 'published' },
      { id: 'job3', title: 'Writer', status: 'paused' },
      { id: 'job4', title: 'Old role', status: 'closed' },
      { id: 'job5', title: 'Not ready', status: 'draft' },
    ]
  if (url === `/jobs/${JOB}/stages`)
    return [{ id: 's1', key: 'applied', name: 'Applied', kind: 'applied' }]
  if (url === `/jobs/${JOB}/applications`) return { items: [app()], counts: {}, stage_counts: {} }
  if (url === APP) {
    if (method === 'patch') person = sentJson<typeof person>(request)
    return {
      ...app(),
      can_decide: true,
      tags: [],
      answers: [
        { question_id: 'p', label: 'Phone', type: 'phone_number', value: person.phone },
        { question_id: 'q', label: 'Why us?', section: 'screening', value: 'The team' },
      ],
      ...can,
    }
  }
  if (url === `${APP}/copy`) return { id: 'a1-copy' }
  if (url === `${APP}/offers`) return offers
  return []
}

beforeEach(() => {
  can = ALL
  permissions = ['job.manage_any']
  offers = []
  status = 'in_review'
  person = { name: 'Sofia Martinez', email: 'sofia@example.com', phone: '+447700900123' }
  calls = fakeFetch((request) =>
    /signatures|mailbox|parsed-resume|booking-links/.test(request.url)
      ? json({ error: { code: 'NOT_FOUND' } }, 404)
      : json({ data: reply(request) }),
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function openMenu(): Promise<HTMLElement> {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ApplicationsView jobId={JOB} openAppId="a1" />
    </QueryClientProvider>,
  )
  const panel = await screen.findByRole('dialog', { name: 'Sofia Martinez' })
  await within(panel).findByText('Why us?')
  fireEvent.click(within(panel).getByRole('button', { name: 'More actions' }))
  return screen.findByRole('listbox', { name: 'More actions for Sofia Martinez' })
}

const row = (name: string): HTMLElement => screen.getByRole('option', { name })
const sent = (method: string, url: string): FakeRequest | undefined =>
  calls.find((call) => call.method === method && call.url === url)
const pressUndo = async (): Promise<void> =>
  void fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))

describe('the panel’s ··· menu', () => {
  it('doesn’t suggest Disqualify for someone who can’t be disqualified', async () => {
    status = 'rejected'
    await openMenu()
    fireEvent.click(row('Delete candidate'))
    const dialog = await screen.findByRole('dialog', { name: 'Delete candidate' })
    expect(dialog).not.toHaveTextContent('Disqualify')
  })

  it('has the seven actions, Delete last after a line', async () => {
    const menu = await openMenu()
    expect(
      within(menu)
        .getAllByRole('option')
        .map((item) => item.textContent),
    ).toEqual([
      'Share candidate',
      'Print profile',
      'Move to another job',
      'Copy to another job',
      'Send offer',
      'Edit candidate',
      'Delete candidate',
    ])
  })

  it('has what the server can’t do yet disabled, and Delete for admins only', async () => {
    can = {}
    await openMenu()
    for (const name of [
      'Move to another job',
      'Copy to another job',
      'Edit candidate',
      'Delete candidate',
    ])
      expect(row(name)).toHaveAttribute('aria-disabled', 'true')
    expect(row('Share candidate')).not.toHaveAttribute('aria-disabled', 'true')
    cleanup()
    can = ALL
    permissions = []
    await openMenu()
    expect(row('Edit candidate')).not.toHaveAttribute('aria-disabled', 'true')
    expect(row('Delete candidate')).toHaveAttribute('aria-disabled', 'true')
  })

  it('shares a link that opens the candidate', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator), { clipboard: { writeText } }),
    )
    await openMenu()
    fireEvent.click(row('Share candidate'))
    expect(await screen.findByText('Link copied')).toBeInTheDocument()
    const link = candidateLink(window.location.origin, JOB, 'a1')
    expect(writeText).toHaveBeenCalledWith(link)
    expect(withoutCandidate(`${link}&from=jobs`)).not.toContain('candidate=')
    expect(withoutCandidate(`${link}&from=jobs`)).toContain('from=jobs')
  })

  it('prints the answers, and clears the sheet afterwards', async () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)
    await openMenu()
    fireEvent.click(row('Print profile'))
    await waitFor(() => expect(print).toHaveBeenCalledOnce())
    const sheet = document.querySelector('body > [data-print-sheet]')
    expect(sheet).toHaveTextContent('+447700900123')
    expect(sheet).toHaveTextContent('The team')
    fireEvent(window, new Event('afterprint'))
    expect(document.querySelector('[data-print-sheet]')).toBeNull()
  })

  it('moves them to another open job, and back with Undo', async () => {
    await openMenu()
    fireEvent.click(row('Move to another job'))
    await screen.findByRole('option', { name: 'Data Analyst' })
    expect(screen.getAllByRole('option').map((item) => item.textContent)).toEqual([
      'Data Analyst',
      'Writer',
    ])
    fireEvent.change(screen.getByRole('combobox', { name: 'Search jobs' }), {
      target: { value: 'data' },
    })
    expect(screen.queryByRole('option', { name: 'Writer' })).toBeNull()
    fireEvent.click(row('Data Analyst'))
    expect(await screen.findByText('Sofia moved to Data Analyst')).toBeInTheDocument()
    const request = sent('post', `${APP}/job`)
    expect(request && sentJson(request)).toEqual({ job_id: 'job2' })
    await pressUndo()
    expect(await screen.findByText('Sofia moved back to Designer')).toBeInTheDocument()
    expect(sent('delete', '/jobs/job2/applications/a1/job')).toBeDefined()
  })

  it('copies them to another job, keeps them here, and removes the copy with Undo', async () => {
    await openMenu()
    fireEvent.click(row('Copy to another job'))
    expect(await screen.findByRole('listbox', { name: 'Copy to another job' })).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('option', { name: 'Data Analyst' }))
    expect(await screen.findByText('Sofia copied to Data Analyst')).toBeInTheDocument()
    const request = sent('post', `${APP}/copy`)
    expect(request && sentJson(request)).toEqual({ job_id: 'job2' })
    expect(screen.getByRole('dialog', { name: 'Sofia Martinez' })).toBeInTheDocument()
    await pressUndo()
    expect(await screen.findByText('Sofia removed from Data Analyst')).toBeInTheDocument()
    expect(sent('delete', '/jobs/job2/applications/a1-copy')).toBeDefined()
    expect(sent('delete', APP)).toBeUndefined()
  })

  it('adds a stage from Move to, and keeps the candidate open', async () => {
    await openMenu()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    const panel = screen.getByRole('dialog', { name: 'Sofia Martinez' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Move to' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Add new stage' }))
    expect(await screen.findByRole('dialog', { name: /stage/i })).toBeInTheDocument()
    expect(panel).toBeInTheDocument()
  })

  it('asks for a new offer’s details, or opens the contract they already have', async () => {
    await openMenu()
    await waitFor(() => expect(row('Send offer')).not.toHaveAttribute('aria-disabled', 'true'))
    fireEvent.click(row('Send offer'))
    expect(await screen.findByRole('dialog', { name: 'Offer details' })).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
    cleanup()
    offers = [{ id: 'o1', status: 'draft', title: 'My draft', body: 'Hello' }]
    await openMenu()
    await waitFor(() => expect(row('Send offer')).not.toHaveAttribute('aria-disabled', 'true'))
    fireEvent.click(row('Send offer'))
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(`/dashboard/jobs/${JOB}/applications/a1/contract`),
    )
  })

  it('edits their details, says what’s wrong, and undoes it', async () => {
    await openMenu()
    fireEvent.click(row('Edit candidate'))
    const dialog = await screen.findByRole('dialog', { name: 'Edit candidate' })
    const name = within(dialog).getByRole('textbox', { name: 'Name' })
    fireEvent.change(name, { target: { value: ' ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(await within(dialog).findByText('Enter their name.')).toBeInTheDocument()
    expect(sent('patch', APP)).toBeUndefined()
    fireEvent.change(name, { target: { value: 'Sofía Martínez' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Candidate updated')).toBeInTheDocument()
    expect(person).toEqual({
      name: 'Sofía Martínez',
      email: 'sofia@example.com',
      phone: '+447700900123',
    })
    await pressUndo()
    await waitFor(() => expect(person.name).toBe('Sofia Martinez'))
  })

  it('asks before deleting, and restores with Undo', async () => {
    await openMenu()
    fireEvent.click(row('Delete candidate'))
    const dialog = await screen.findByRole('dialog', { name: 'Delete candidate' })
    expect(dialog).toHaveTextContent('To reject them, use Disqualify instead.')
    expect(sent('delete', APP)).toBeUndefined()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Sofia deleted')).toBeInTheDocument()
    expect(sent('delete', APP)).toBeDefined()
    await pressUndo()
    expect(await screen.findByText('Sofia restored')).toBeInTheDocument()
    expect(sent('post', `${APP}/restore`)).toBeDefined()
  })
})
