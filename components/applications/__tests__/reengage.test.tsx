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
        ? { decided_at: DECIDED, disqualify_reason: 'not_qualified', status_note: 'No visa' }
        : {}),
    }
  if (url === `${APP}/emails` && method === 'get') return emails
  if (url === `${APP}/emails`) {
    const sent = sentJson<Record<string, unknown>>(request)
    const saved = { ...sent, id: `m${calls.length}` }
    emails = [{ ...saved, status: 'scheduled', scheduled_at: sent.schedule_at }, ...emails]
    return emails[0]
  }
  if (method === 'delete' && url.startsWith(`${APP}/emails/`)) {
    emails = emails.filter((mail) => !url.endsWith(`/${String(mail.id)}`))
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
    // Else the server stops it, now that they are back.
    expect(sentJson(calls.find((call) => call.url === `${APP}/stage`)!)).toMatchObject({
      keep_email: true,
    })
    expect(screen.getByText(/^Email sends 05 Jan \d\d:\d\d$/)).toBeInTheDocument()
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
    expect(document.activeElement).toBe(within(dialog).getByRole('textbox', { name: 'Subject' }))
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

describe('Undo of a re-engagement', () => {
  const AGAIN = {
    stage_id: 'disqualified',
    reason: 'not_qualified',
    note: 'No visa',
    notify: false,
  }
  const stageSent = () => sentJson(calls.findLast((call) => call.url === `${APP}/stage`)!)

  it('disqualifies them again for the same reason, asking nothing, and closes the follow-up', async () => {
    emails = [{ ...WAITING, status: 'sent' }]
    const list = await openMenu()
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    await screen.findByRole('dialog', { name: 'Follow up email' })
    fireEvent.click(screen.getByRole('button', { name: 'Undo', hidden: true }))
    await screen.findByText('Sofia moved back to Disqualified')
    expect(stageSent()).toEqual(AGAIN)
    expect(writes()).toEqual(['post /stage', 'post /stage'])
    expect(screen.queryByRole('dialog', { name: 'Follow up email' })).toBeNull()
    expect(screen.queryByRole('dialog', { name: /Disqualification Reason/ })).toBeNull()
  })

  it('puts back the scheduled email it stopped', async () => {
    emails = [WAITING]
    const list = await openMenu()
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    await screen.findByText('Sofia moved to Shortlisted')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await screen.findByText('Sofia moved back to Disqualified')
    expect(writes()).toEqual(['post /stage', 'delete /emails/m1', 'post /stage', 'post /emails'])
    expect(sentJson(calls.findLast((call) => call.method === 'post')!)).toMatchObject({
      subject: 'Your application',
      schedule_at: WAITING.scheduled_at,
    })
  })

  it('says so when that email can’t be put back', async () => {
    emails = [WAITING]
    refuse = /\/emails$/
    const list = await openMenu()
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    await screen.findByText('Sofia moved to Shortlisted')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await screen.findByText(/scheduled email couldn’t be put back/)
    expect(stage).toBe('disqualified')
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

describe('editing the scheduled email', () => {
  // Within the 90 days the server takes.
  const SOON = { ...WAITING, scheduled_at: new Date(Date.now() + 86_400_000).toISOString() }
  async function openEditor(): Promise<HTMLElement> {
    await openMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Edit scheduled email' }))
    return screen.findByRole('dialog', { name: 'Disqualification email' })
  }
  const setSubject = (dialog: HTMLElement, value: string) =>
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Subject' }), {
      target: { value },
    })
  const save = (dialog: HTMLElement) =>
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Edit' }))
  const posted = () => sentJson(calls.findLast((call) => call.method === 'post')!)

  it('puts the changed email in its place, at the same time, and Undo puts it back', async () => {
    emails = [SOON]
    const dialog = await openEditor()
    expect(
      within(dialog).getByText('Reason: Doesn’t meet required qualifications'),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Subject' })).toHaveValue('Your application')
    setSubject(dialog, 'An update')
    save(dialog)
    await screen.findByText('Email updated')
    expect(writes()).toEqual(['post /emails', 'delete /emails/m1'])
    expect(posted()).toEqual({
      subject: 'An update',
      body: 'Thank you.',
      schedule_at: SOON.scheduled_at,
    })
    expect(screen.queryByRole('dialog', { name: 'Disqualification email' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(writes()).toHaveLength(4))
    expect(posted()).toMatchObject({ subject: 'Your application' })
    expect(emails).toHaveLength(1)
  })

  it('changes nothing on Back, or when nothing was changed', async () => {
    emails = [SOON]
    const dialog = await openEditor()
    save(dialog)
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Disqualification email' })).toBeNull(),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Edit scheduled email' }))
    const again = await screen.findByRole('dialog', { name: 'Disqualification email' })
    setSubject(again, 'An update')
    fireEvent.click(within(again).getByRole('button', { name: 'Back' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Disqualification email' })).toBeNull(),
    )
    expect(writes()).toEqual([])
  })

  it('never leaves two emails when the first has already gone', async () => {
    emails = [SOON]
    refuse = /\/emails\/m1$/
    const dialog = await openEditor()
    setSubject(dialog, 'An update')
    save(dialog)
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('It may have gone already')
    expect(emails.map((mail) => mail.id)).toEqual(['m1'])
  })

  it('keeps the email when the changed one is refused', async () => {
    emails = [SOON]
    refuse = /\/emails$/
    const dialog = await openEditor()
    setSubject(dialog, 'An update')
    save(dialog)
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('It is final.')
    expect(writes()).toEqual(['post /emails'])
    expect(emails).toHaveLength(1)
  })

  it('says its files have to be attached again', async () => {
    emails = [{ ...SOON, attachments: [{ id: 'f1', filename: 'Feedback.pdf', size: 10 }] }]
    const dialog = await openEditor()
    expect(
      within(dialog).getByText('If you save changes, attach Feedback.pdf again.'),
    ).toBeInTheDocument()
  })

  it('won’t change one that is about to go', async () => {
    emails = [{ ...SOON, scheduled_at: new Date(Date.now() + 20_000).toISOString() }]
    const dialog = await openEditor()
    setSubject(dialog, 'An update')
    save(dialog)
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('about to go')
    expect(writes()).toEqual([])
  })
})
