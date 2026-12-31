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

// The panel's Disqualify menu (Figma 11311:254263): Figma's reasons, the note
// "Other" needs, Send email unticked, and an email sent tomorrow.
const JOB = 'job1'
const APPS = `/jobs/${JOB}/applications`
const STAGES = ['Applied', 'Interview', 'Hired', 'Disqualified'].map((name, position) => ({
  id: name.toLowerCase(),
  key: name.toLowerCase(),
  kind: name.toLowerCase(),
  name,
  position,
  final: position > 1,
}))
const TEMPLATE = {
  id: 't1',
  name: 'Early stage disqualification',
  subject: 'Your application',
  body: '<p>Thank you for applying.</p>',
  stages: ['disqualified'],
}

let stage: string
let body: string
let calls: FakeRequest[]

const app = () => ({
  id: 'a1',
  name: 'Sofia Martinez',
  email: 'a1@example.com',
  status: stage === 'disqualified' ? 'rejected' : 'in_review',
  stage_id: stage,
  submitted_at: '2026-12-01T10:00:00Z',
})

function reply(request: FakeRequest): unknown {
  const { url } = request
  if (url === '/hiring/me') return { user_id: 'u1', permissions: [] }
  if (url === `/jobs/${JOB}`) return { id: JOB, title: 'Designer', created_by: 'u1' }
  if (url === `/jobs/${JOB}/stages`) return STAGES
  if (url === '/hiring/disqualification-reasons') return [{ code: 'other', label: 'Other' }]
  if (url === '/hiring/applicant-settings') return { send_status_emails: true }
  if (url === '/hiring/email-templates') return [{ ...TEMPLATE, body }]
  if (url === APPS) return { items: [app()], counts: {}, stage_counts: {} }
  if (url === `${APPS}/a1/stage`) {
    stage = sentJson<{ stage_id: string }>(request).stage_id
    return { stage_id: stage, status: app().status }
  }
  if (url === `${APPS}/a1`) return { ...app(), can_decide: true, tags: [] }
  if (url.endsWith('/activity')) return { items: [] }
  if (request.method === 'post') return {}
  return []
}

/** What the last stage move sent. */
const moved = () =>
  sentJson<Record<string, unknown>>(calls.findLast((call) => call.url.endsWith('/stage'))!)

async function openMenu(): Promise<HTMLElement> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ApplicationsView jobId={JOB} />
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Sofia Martinez' }))
  const panel = await screen.findByRole('dialog', { name: 'Sofia Martinez' })
  const button = () =>
    within(panel)
      .getAllByRole('button', { name: 'Disqualify' })
      .find((b) => b.getAttribute('aria-haspopup') === 'dialog')!
  await waitFor(() => expect(button()).toBeEnabled())
  fireEvent.click(button())
  return panel
}

const pick = (reason: string) =>
  fireEvent.click(
    within(screen.getByRole('listbox', { name: 'Reason for disqualifying' })).getByText(reason),
  )

/** The blue Disqualify inside the menu, not the red one that opens it. */
const confirmButton = () =>
  screen
    .getAllByRole('button', { name: 'Disqualify' })
    .find((b) => b.getAttribute('aria-haspopup') !== 'dialog')!

beforeEach(() => {
  window.localStorage.clear()
  stage = 'applied'
  body = TEMPLATE.body
  calls = fakeFetch(async (request) => {
    if (/signatures|mailbox|parsed-resume|booking-links/.test(request.url))
      return json({ error: { code: 'NOT_FOUND' } }, 404)
    return json({ data: reply(request) })
  })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the Disqualify menu', () => {
  it('lists Figma’s reasons in their groups, and search narrows them', async () => {
    await openMenu()
    const list = await screen.findByRole('listbox', { name: 'Reason for disqualifying' })
    for (const title of ['Not a match', 'Withdrew', 'Role closed'])
      expect(within(list).getByText(title)).toBeInTheDocument()
    expect(within(list).getByText('Accepted another offer')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: 'Search a reason' }), {
      target: { value: 'offer' },
    })
    expect(within(list).queryByText('Not a match')).not.toBeInTheDocument()
    expect(within(list).getByText('Accepted another offer')).toBeInTheDocument()
  })

  it('needs a note for “Other”, and remembers the reason for next time', async () => {
    await openMenu()
    pick('Other (requires a note)')
    await screen.findByText('Early stage disqualification')
    expect(confirmButton()).toBeDisabled()
    // Needed, so it can't be hidden.
    expect(screen.queryByRole('button', { name: /^(Add|Hide|Show) note$/ })).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: 'Add a note' }), {
      target: { value: 'Moved abroad' },
    })
    expect(confirmButton()).toBeEnabled()
    fireEvent.click(confirmButton())
    await screen.findByText('Sofia Disqualified')
    expect(moved()).toMatchObject({ stage_id: 'disqualified', reason: 'other' })
    expect(window.localStorage.getItem('openhr.disqualify.recent')).toContain('other')
  })

  it('Hide note puts the note away without losing it, and it is still saved', async () => {
    await openMenu()
    pick('Duplicate application')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Send email' }))
    const field = () => screen.queryByRole('textbox', { name: 'Add a note (optional)' })
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }))
    expect(field()).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hide note' }))
    expect(field()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }))
    fireEvent.change(field()!, { target: { value: 'Applied twice' } })
    fireEvent.click(screen.getByRole('button', { name: 'Hide note' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show note' }))
    expect(field()).toHaveValue('Applied twice')
    fireEvent.click(screen.getByRole('button', { name: 'Hide note' }))
    fireEvent.click(confirmButton())
    await screen.findByText('Sofia Disqualified')
    expect(JSON.stringify(moved())).toContain('Applied twice')
  })

  it('an email that still needs something opens in the preview, with no red text in the menu', async () => {
    body = 'See {{booking_link}}'
    await openMenu()
    pick('Position filled')
    await screen.findByText('Early stage disqualification')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(confirmButton()).toBeEnabled()
    fireEvent.click(confirmButton())
    const dialog = await screen.findByRole('dialog', { name: 'Preview and edit email' })
    // Figma 11311:250515: the reason over the email, and no card of its own.
    expect(within(dialog).getByText('Reason: Position filled')).toBeInTheDocument()
    expect(within(dialog).getByRole('region', { name: 'New mail' }).className).not.toContain(
      'outline-border',
    )
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled()
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(calls.some((call) => call.url.endsWith('/stage'))).toBe(false)
  })

  it('sends no email at all when Send email is unticked', async () => {
    await openMenu()
    pick('Duplicate application')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Send email' }))
    expect(screen.queryByText('Template')).not.toBeInTheDocument()
    fireEvent.click(confirmButton())
    await screen.findByText('Sofia Disqualified')
    expect(moved()).toMatchObject({ reason: 'duplicate', notify: false })
    expect(moved()).not.toHaveProperty('message')
  })

  it('schedules the template for tomorrow at the chosen time', async () => {
    await openMenu()
    pick('Position filled')
    await screen.findByText('Early stage disqualification')
    fireEvent.click(screen.getByRole('radio', { name: 'Tomorrow' }))
    fireEvent.click(screen.getByRole('button', { name: /, \w+ \d+ 9:00am/ }))
    // Opened from the keyboard: ↓ goes on from the chosen 9:00.
    const list = screen.getByRole('listbox', { name: 'Time' })
    expect(list).toHaveFocus()
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(list.querySelector('[data-active]')).toHaveTextContent('09:30 AM')
    fireEvent.click(within(list).getByText('11:30 AM'))
    expect(screen.getByRole('button', { name: /, \w+ \d+ 11:30am/ })).toHaveFocus()
    fireEvent.click(confirmButton())
    await screen.findByText('Sofia Disqualified')
    const sent = moved() as {
      message: { subject: string; template_id: string; schedule_at: string }
    }
    expect(sent).not.toHaveProperty('notify')
    expect(sent.message).toMatchObject({ subject: 'Your application', template_id: 't1' })
    const at = new Date(sent.message.schedule_at)
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    expect([at.getDate(), at.getHours(), at.getMinutes()]).toEqual([tomorrow.getDate(), 11, 30])
  })

  it('a press inside the preview leaves it and the menu open, and Save goes back to the menu', async () => {
    await openMenu()
    pick('Position filled')
    await screen.findByText('Early stage disqualification')
    fireEvent.click(screen.getByRole('button', { name: 'Preview and edit email' }))
    const dialog = await screen.findByRole('dialog', { name: 'Preview and edit email' })
    fireEvent.pointerDown(within(dialog).getByRole('textbox', { name: 'Message' }))
    expect(dialog).toBeInTheDocument()
    const subject = within(dialog).getByRole('textbox', { name: 'Subject' })
    fireEvent.pointerDown(subject)
    fireEvent.change(subject, { target: { value: 'About your application' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(dialog).not.toBeInTheDocument()
    // The menu is still there, and sends what was saved.
    fireEvent.click(confirmButton())
    await screen.findByText('Sofia Disqualified')
    expect(moved()).toMatchObject({ message: { subject: 'About your application' } })
  })

  it('the note stops growing at 200px, however far its corner is dragged', async () => {
    const panel = await openMenu()
    pick('Unresponsive')
    fireEvent.click(within(panel).getByRole('button', { name: 'Add note' }))
    const note = within(panel).getByRole('textbox', { name: 'Add a note (optional)' })
    const box = note.closest<HTMLElement>('.isolate')!
    const handle = box.querySelector<HTMLElement>('[data-resize-handle]')!
    Object.assign(handle, { setPointerCapture: () => {}, hasPointerCapture: () => true })
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 })
    fireEvent.pointerMove(handle, { clientY: 900, pointerId: 1 })
    fireEvent.pointerUp(handle, { pointerId: 1 })
    expect(box).toHaveStyle({ height: '200px', maxHeight: '200px' })
  })
})
