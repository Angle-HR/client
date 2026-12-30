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

// Re-engaging a disqualified candidate (Figma 11311:249972 while the rejection
// email is waiting, 11311:249973 once it has gone).
const JOB = 'job1'
const APP = `/jobs/${JOB}/applications/a1`
const STAGES = ['Applied', 'Shortlisted', 'Interview', 'Offer', 'Hired', 'Disqualified'].map(
  (name, position) => ({
    id: name.toLowerCase(),
    key: name.toLowerCase(),
    kind: name.toLowerCase(),
    name,
    position,
    final: position > 3,
  }),
)
const DECIDED = '2026-11-05T10:00:00Z'
const WAITING = {
  id: 'm1',
  subject: 'Your application',
  body: 'Thank you.',
  status: 'scheduled',
  scheduled_at: '2099-01-05T09:00:00Z',
  created_at: DECIDED,
}

let stage: string
let emails: Array<Record<string, unknown>>
let refuse: RegExp | null
let calls: FakeRequest[]

const app = () => ({
  id: 'a1',
  name: 'Sofia Martinez',
  email: 'a1@example.com',
  status: stage === 'disqualified' ? 'rejected' : 'in_review',
  stage_id: stage,
  submitted_at: '2026-10-16T09:34:00Z',
})

function reply(request: FakeRequest): unknown {
  const { url, method } = request
  if (url === '/hiring/me') return { user_id: 'u1', permissions: [] }
  if (url === `/jobs/${JOB}`) return { id: JOB, title: 'Designer', created_by: 'u1' }
  if (url === `/jobs/${JOB}/stages`) return STAGES
  if (url === '/hiring/disqualification-reasons')
    return [{ code: 'not_qualified', label: 'Doesn’t meet required qualifications' }]
  if (url === `/jobs/${JOB}/applications`) return { items: [app()], counts: {}, stage_counts: {} }
  if (url === `${APP}/stage`) {
    stage = sentJson<{ stage_id: string }>(request).stage_id
    return { stage_id: stage, status: app().status }
  }
  if (url === APP)
    return {
      ...app(),
      can_decide: true,
      tags: [],
      ...(stage === 'disqualified'
        ? { decided_at: DECIDED, disqualify_reason: 'not_qualified' }
        : {}),
    }
  if (url === `${APP}/emails` && method === 'get') return emails
  if (url === `${APP}/emails/m1`) {
    emails = []
    return {}
  }
  if (url.endsWith('/activity')) return { items: [] }
  if (method === 'post') return {}
  return []
}

const writes = () =>
  calls
    .filter((call) => call.method !== 'get')
    .map((call) => `${call.method} ${call.url.replace(APP, '')}`)

async function openMenu(): Promise<HTMLElement> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ApplicationsView jobId={JOB} />
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Sofia Martinez' }))
  const button = await screen.findByRole('button', { name: 'Re-engage' })
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
  return screen.findByRole('listbox', { name: 'Move back to' })
}

beforeEach(() => {
  window.localStorage.clear()
  stage = 'disqualified'
  emails = []
  refuse = null
  calls = fakeFetch(async (request) => {
    if (/signatures|mailbox|parsed-resume|booking-links/.test(request.url))
      return json({ error: { code: 'NOT_FOUND' } }, 404)
    if (request.method !== 'get' && refuse?.test(request.url))
      return json({ error: { code: 'CONFLICT', message: 'It is final.' } }, 409)
    return json({ data: reply(request) })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Re-engage', () => {
  it('lists Figma’s stages in its order, without Hired', async () => {
    const list = await openMenu()
    expect(
      within(list)
        .getAllByRole('option')
        .map((row) => row.textContent),
    ).toEqual(['Shortlisted', 'Interview', 'Offer', 'Applied'])
  })

  it('cancels the scheduled rejection email, after the move', async () => {
    emails = [WAITING]
    const list = await openMenu()
    expect(screen.getByRole('checkbox', { name: 'Cancel scheduled email' })).toBeChecked()
    expect(screen.queryByText(/was disqualified on/)).toBeNull()
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    await screen.findByText('Sofia moved to Shortlisted')
    expect(writes()).toEqual(['post /stage', 'delete /emails/m1'])
    expect(screen.queryByRole('dialog', { name: 'Follow up email' })).toBeNull()
    await waitFor(() => expect(screen.queryByText(/^Email sends/)).toBeNull())
  })

  it('leaves the scheduled email alone when unticked', async () => {
    emails = [WAITING]
    const list = await openMenu()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Cancel scheduled email' }))
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    await screen.findByText('Sofia moved to Shortlisted')
    expect(writes()).toEqual(['post /stage'])
    expect(screen.getByText(/^Email sends 05 Jan 2099 at/)).toBeInTheDocument()
  })

  it('keeps the scheduled email when the move is refused', async () => {
    emails = [WAITING]
    refuse = /\/stage$/
    const list = await openMenu()
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    await screen.findByText('It is final.')
    expect(writes()).toEqual(['post /stage'])
  })

  it('says so when the scheduled email had already gone', async () => {
    emails = [WAITING]
    refuse = /\/emails\/m1$/
    const list = await openMenu()
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    await screen.findByText('Sofia moved to Shortlisted, but the scheduled email wasn’t cancelled')
  })

  it('opens the follow-up email once they have moved, and sends it', async () => {
    emails = [{ ...WAITING, status: 'sent' }]
    const list = await openMenu()
    expect(screen.getByRole('checkbox', { name: 'Send follow-up email.' })).toBeChecked()
    expect(screen.getByText('Sofia was disqualified on 05 Nov 2026.')).toBeInTheDocument()
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    const dialog = await screen.findByRole('dialog', { name: 'Follow up email' })
    expect(writes()).toEqual(['post /stage'])
    expect(
      within(dialog).getByText('Reason: Doesn’t meet required qualifications'),
    ).toBeInTheDocument()
    // Figma has no bin here.
    expect(within(dialog).queryByRole('button', { name: 'Delete draft' })).toBeNull()
    const send = within(dialog).getByRole('button', { name: 'Send follow-up mail' })
    expect(send).toBeDisabled()
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Subject' }), {
      target: { value: 'Good news' },
    })
    const message = within(dialog).getByRole('textbox', { name: 'Message' })
    message.textContent = 'We would like to talk again.'
    fireEvent.input(message)
    fireEvent.click(send)
    await screen.findByText('Sofia moved to Shortlisted and follow-up email sent')
    expect(writes()).toEqual(['post /stage', 'post /emails'])
    expect(screen.queryByRole('dialog', { name: 'Follow up email' })).toBeNull()
  })

  it('Back leaves them moved with nothing sent', async () => {
    const list = await openMenu()
    fireEvent.click(within(list).getByRole('option', { name: 'Interview' }))
    const dialog = await screen.findByRole('dialog', { name: 'Follow up email' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Back' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Follow up email' })).toBeNull(),
    )
    // The first toast may still be on its way out.
    expect((await screen.findAllByText('Sofia moved to Interview')).length).toBeGreaterThan(0)
    expect(writes()).toEqual(['post /stage'])
  })

  it('unticked, only moves them', async () => {
    const list = await openMenu()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Send follow-up email.' }))
    fireEvent.click(within(list).getByRole('option', { name: 'Offer' }))
    await screen.findByText('Sofia moved to Offer')
    expect(screen.queryByRole('dialog', { name: 'Follow up email' })).toBeNull()
  })
})

describe('the scheduled email under Next up', () => {
  it('is deleted with ✕, and Undo schedules it again', async () => {
    emails = [WAITING]
    await openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Delete scheduled email' }))
    await screen.findByText('Email deleted')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(writes()).toEqual(['delete /emails/m1', 'post /emails']))
    expect(sentJson(calls.findLast((call) => call.method === 'post')!)).toMatchObject({
      subject: 'Your application',
      schedule_at: WAITING.scheduled_at,
    })
  })
})
