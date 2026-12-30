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

// Moving candidates forward and back between stages (Figma 11747:1028505),
// against a fake API that keeps each one's stage.
const JOB = 'job1'
const APPS = `/jobs/${JOB}/applications`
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
const STATUS: Record<string, string> = { hired: 'hired', disqualified: 'rejected' }

let stageOf: Record<string, string>
let offers: unknown[]
let interviews: unknown[]
let permissions: string[]
let fail: RegExp | null
let calls: FakeRequest[]

const NAMES: Record<string, string> = { a1: 'Sofia Martinez', a2: 'Liam Chen', a3: 'Nia Smith' }
const row = (id: string) => ({
  id,
  name: NAMES[id],
  email: `${id}@example.com`,
  status: STATUS[stageOf[id]!] ?? 'in_review',
  stage_id: stageOf[id],
  submitted_at: `2026-12-0${id.slice(1)}T10:00:00Z`,
})

function reply(request: FakeRequest): unknown {
  const { url, method } = request
  if (url === '/hiring/me') return { user_id: 'u1', permissions }
  if (url === `/jobs/${JOB}`) return { id: JOB, title: 'Designer', created_by: 'u1' }
  if (url === `/jobs/${JOB}/stages`) return STAGES
  if (url === '/hiring/disqualification-reasons') return [{ code: 'not_a_fit', label: 'Not a fit' }]
  if (url === '/hiring/applicant-settings') return { send_status_emails: false }
  if (url === APPS) return { items: Object.keys(stageOf).map(row), counts: {}, stage_counts: {} }
  if (url === `${APPS}/bulk/stage`) {
    const sent = sentJson<{ application_ids: string[]; stage_id: string }>(request)
    for (const id of sent.application_ids) stageOf[id] = sent.stage_id
    return sent.application_ids.map((id) => ({ application_id: id, ok: true }))
  }
  const id = /applications\/(a\d)/.exec(url)?.[1]
  if (id && url.endsWith('/stage')) {
    stageOf[id] = sentJson<{ stage_id: string }>(request).stage_id
    return { stage_id: stageOf[id], status: row(id).status }
  }
  if (id && url === `${APPS}/${id}`) return { ...row(id), can_decide: true, tags: [] }
  if (url.endsWith('/offers')) return offers
  if (url.endsWith('/interviews')) return interviews
  if (url.endsWith('/activity')) return { items: [] }
  if (method === 'post') return {}
  return []
}

/** The writes since the page opened, as "post /path" without the job. */
const writes = () =>
  calls.filter((call) => call.method !== 'get').map((call) => call.url.replace(`${APPS}/`, ''))

function renderPage(): void {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ApplicationsView jobId={JOB} />
    </QueryClientProvider>,
  )
}

/** Opens a row's ··· menu and its stages. */
async function openStages(name: string): Promise<HTMLElement> {
  await screen.findByRole('button', { name })
  // The menu is off until it's known they may decide.
  const more = screen.getByRole('button', { name: new RegExp(`(More|Actions).*${name}`) })
  await waitFor(() => {
    if (!screen.queryByRole('option', { name: 'Move to stage' })) fireEvent.click(more)
    expect(screen.getByRole('option', { name: 'Move to stage' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })
  fireEvent.click(screen.getByRole('option', { name: 'Move to stage' }))
  return screen.findByRole('listbox', { name: 'Move to stage' })
}

async function move(name: string, stage: string): Promise<void> {
  fireEvent.click(within(await openStages(name)).getByRole('option', { name: stage }))
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const dialog = (name: string) => screen.findByRole('dialog', { name })

const BOOKED = {
  id: 'i1',
  status: 'scheduled',
  starts_at: '2099-11-20T14:00:00Z',
  ends_at: '2099-11-20T14:30:00Z',
  timezone: 'Europe/London',
}

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  stageOf = { a1: 'applied', a2: 'shortlisted', a3: 'interview' }
  offers = []
  interviews = []
  permissions = []
  fail = null
  calls = fakeFetch(async (request) => {
    if (request.method !== 'get' && fail?.test(request.url))
      return json({ error: { message: 'Server error' } }, 500)
    if (/signatures|mailbox|parsed-resume|booking-links/.test(request.url))
      return json({ error: { code: 'NOT_FOUND' } }, 404)
    return json({ data: reply(request) })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('moving with nothing to ask', () => {
  it('lists every stage but their own, Applied among them', async () => {
    renderPage()
    const list = await openStages('Liam Chen')
    expect(
      within(list)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Applied', 'Interview', 'Offer', 'Hired', 'Disqualified', 'Add new stage'])
  })

  it('moves at once, and Undo goes back even to Applied', async () => {
    renderPage()
    await move('Sofia Martinez', 'Shortlisted')
    expect(await screen.findByText('Sofia moved to Shortlisted')).toBeInTheDocument()
    press('Undo')
    expect(await screen.findByText('Sofia moved back to Applied')).toBeInTheDocument()
    expect(stageOf.a1).toBe('applied')
  })

  it('moves back at once when nothing was booked or sent', async () => {
    renderPage()
    await move('Nia Smith', 'Shortlisted')
    expect(await screen.findByText('Nia moved to Shortlisted')).toBeInTheDocument()
  })

  it('does not move someone whose offers couldn’t be read', async () => {
    renderPage()
    const list = await openStages('Nia Smith')
    const plain = calls
    calls = fakeFetch(async (request) =>
      request.url.endsWith('/offers')
        ? json({ error: { message: 'Offers are down' } }, 500)
        : json({ data: reply(request) }),
    )
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    expect(await screen.findByText(/Offers are down|did not go through/)).toBeInTheDocument()
    expect(plain.concat(calls).some((call) => call.url.endsWith('/stage'))).toBe(false)
  })
})

describe('moving on to Interview', () => {
  it('asks about the invite, and only moves them when told not to send', async () => {
    renderPage()
    await move('Liam Chen', 'Interview')
    const box = await dialog('Move Liam to Interview')
    expect(box).toHaveTextContent(
      'Send Liam an interview invite now, or send it later from their profile.',
    )
    expect(within(box).getByRole('checkbox')).not.toBeChecked()
    expect(writes()).toEqual([])
    press('Move without sending')
    expect(await screen.findByText('Liam moved to Interview')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Liam Chen' })).toBeNull()
  })

  it('Send invite moves them and opens Schedule on them', async () => {
    renderPage()
    await move('Liam Chen', 'Interview')
    await dialog('Move Liam to Interview')
    press('Send invite')
    const panel = await dialog('Liam Chen')
    expect(within(panel).getByRole('tab', { name: /Communications/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(writes()).toEqual(['a2/stage'])
  })

  it.each(['Move without sending', 'Send invite'])(
    '"Don’t ask again" with %s: the next one only moves, and nothing opens',
    async (button) => {
      renderPage()
      await move('Liam Chen', 'Interview')
      fireEvent.click(within(await dialog('Move Liam to Interview')).getByRole('checkbox'))
      press(button)
      await screen.findByText('Liam moved to Interview')
      cleanup()
      renderPage()
      await move('Sofia Martinez', 'Interview')
      expect(await screen.findByText('Sofia moved to Interview')).toBeInTheDocument()
      expect(screen.queryByRole('dialog')).toBeNull()
    },
  )
})

describe('moving back', () => {
  it('asks about a booked interview: keeping it only moves them', async () => {
    interviews = [BOOKED]
    renderPage()
    await move('Nia Smith', 'Shortlisted')
    expect(await dialog('Move Nia back to Shortlisted')).toHaveTextContent(
      'Nia has an interview on Fri 20 Nov at 14:00. Cancel it, or keep it booked?',
    )
    press('Keep it')
    await screen.findByText('Nia moved to Shortlisted')
    expect(writes()).toEqual(['a3/stage'])
  })

  it('Cancel and notify cancels it first and tells the candidate', async () => {
    interviews = [BOOKED]
    renderPage()
    await move('Nia Smith', 'Applied')
    await dialog('Move Nia back to Applied')
    press('Cancel and notify')
    await screen.findByText('Nia moved to Applied')
    expect(writes()).toEqual(['a3/interviews/i1/cancel', 'a3/stage'])
    const cancel = calls.find((call) => call.url.endsWith('/cancel'))!
    expect(sentJson(cancel)).toEqual({ notify: true })
  })

  it('says a drafted offer is there, and leaves it', async () => {
    stageOf.a3 = 'offer'
    offers = [{ id: 'o1', status: 'draft' }]
    renderPage()
    await move('Nia Smith', 'Interview')
    expect(await dialog('Move Nia back to Interview')).toHaveTextContent(
      'An offer has been drafted for this candidate.',
    )
    press('Move')
    await screen.findByText('Nia moved to Interview')
    expect(writes()).toEqual(['a3/stage'])
  })

  /** Up to the withdrawal email, with a reason and note given. */
  async function toWithdrawalEmail(): Promise<void> {
    stageOf.a3 = 'offer'
    offers = [{ id: 'o1', status: 'sent' }]
    renderPage()
    await move('Nia Smith', 'Shortlisted')
    await dialog('Move Nia back to Shortlisted')
    press('Withdraw offer')
    const form = await dialog('Withdraw contract')
    expect(screen.getByRole('button', { name: 'Send withdrawal email' })).toBeDisabled()
    fireEvent.click(within(form).getByRole('combobox'))
    fireEvent.click(await screen.findByRole('option', { name: 'Budget or headcount changed' }))
    fireEvent.change(within(form).getByPlaceholderText('Add context for your team'), {
      target: { value: 'Team is frozen' },
    })
    press('Send withdrawal email')
    expect(await dialog('Contract withdrawal email')).toHaveTextContent(
      'Reason: Budget or headcount changed',
    )
  }

  it('withdraws a sent offer, writes to them, keeps the reason as a note, then moves', async () => {
    await toWithdrawalEmail()
    expect(writes()).toEqual([])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled())
    // The company and sender aren't known here, so those variables need text.
    const box = screen.getByRole('textbox', { name: 'Message' })
    box.textContent = 'We have withdrawn it.'
    fireEvent.input(box)
    fireEvent.click(await screen.findByRole('button', { name: 'Send' }))
    await screen.findByText('Nia moved to Shortlisted')
    expect(writes()[0]).toBe('a3/offers/o1/withdraw')
    expect(writes().slice(1, 3).sort()).toEqual(['a3/emails', 'a3/notes'])
    expect(writes()[3]).toBe('a3/stage')
    const noted = calls.find((call) => call.url.endsWith('/notes') && call.method === 'post')!
    expect(sentJson<{ body: string }>(noted).body).toBe(
      'Offer withdrawn: Budget or headcount changed\n\nTeam is frozen',
    )
  })

  it('says the offer is withdrawn when the move after it fails', async () => {
    fail = /\/stage$/
    await toWithdrawalEmail()
    const box = screen.getByRole('textbox', { name: 'Message' })
    box.textContent = 'We have withdrawn it.'
    fireEvent.input(box)
    fireEvent.click(await screen.findByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Nia wasn’t moved to Shortlisted')).toBeInTheDocument()
    expect(screen.getByText(/The offer was withdrawn\./)).toBeInTheDocument()
    expect(stageOf.a3).toBe('offer')
  })

  it('changes nothing when it is closed part way', async () => {
    await toWithdrawalEmail()
    press('Back')
    const form = await dialog('Withdraw contract')
    // What was given is kept.
    expect(form).toHaveTextContent('Budget or headcount changed')
    press('Cancel')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(writes()).toEqual([])
  })

  it('moves someone back from Hired for an admin only', async () => {
    stageOf.a3 = 'hired'
    renderPage()
    const options = within(await openStages('Nia Smith')).getAllByRole('option')
    for (const option of options.slice(0, 5))
      expect(option).toHaveAttribute('aria-disabled', 'true')
    cleanup()
    permissions = ['job.manage_any']
    renderPage()
    await move('Nia Smith', 'Interview')
    expect(await screen.findByText('Nia moved to Interview')).toBeInTheDocument()
  })
})

describe('a disqualified candidate', () => {
  it('comes back without an email unless one is asked for', async () => {
    stageOf.a3 = 'disqualified'
    renderPage()
    await move('Nia Smith', 'Shortlisted')
    const box = await dialog('Move Nia back to Shortlisted')
    expect(within(box).getByRole('radio', { name: 'Don’t notify' })).toBeChecked()
    press('Move')
    await screen.findByText('Nia moved to Shortlisted')
    expect(writes()).toEqual(['a3/stage'])
    // Straight back there, with nothing asked again.
    press('Undo')
    await screen.findByText('Nia moved back to Disqualified')
    expect(stageOf.a3).toBe('disqualified')
    expect(screen.queryByRole('dialog', { name: /Disqualification Reason/ })).toBeNull()
  })

  it('is written to only once they are back', async () => {
    stageOf.a3 = 'disqualified'
    renderPage()
    await move('Nia Smith', 'Shortlisted')
    fireEvent.click(
      within(await dialog('Move Nia back to Shortlisted')).getByRole('radio', {
        name: 'Send email',
      }),
    )
    press('Draft mail')
    const subject = await screen.findByRole('textbox', { name: 'Subject' })
    fireEvent.change(subject, { target: { value: 'Good news' } })
    const box = screen.getByRole('textbox', { name: 'Message' })
    box.textContent = 'You are back in.'
    fireEvent.input(box)
    press('Move & send')
    await screen.findByText('Nia moved to Shortlisted')
    expect(writes()).toEqual(['a3/stage', 'a3/emails'])
  })
})

describe('moving a group', () => {
  it('Undo puts each one back in the stage they were in', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Liam Chen' })
    for (const name of ['Liam Chen', 'Nia Smith', 'Sofia Martinez'])
      fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(name) }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move to' })).toBeEnabled())
    press('Move to')
    fireEvent.click(await screen.findByRole('option', { name: 'Hired' }))
    await screen.findByText('3 candidates moved to Hired')
    press('Undo')
    expect(await screen.findByText('3 candidates moved back')).toBeInTheDocument()
    expect(stageOf).toEqual({ a1: 'applied', a2: 'shortlisted', a3: 'interview' })
  })

  /** Ticks these, then opens one row's menu. */
  async function menuWithTicked(ticked: string[], name: string): Promise<HTMLElement> {
    renderPage()
    await screen.findByRole('button', { name })
    for (const one of ticked)
      fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(one) }))
    return openStages(name)
  }

  it('a ticked row’s menu moves everyone ticked, and Undo puts them back', async () => {
    const list = await menuWithTicked(['Liam Chen', 'Sofia Martinez'], 'Liam Chen')
    const menu = screen.getByRole('listbox', { name: 'Actions for 2 candidates' })
    expect(
      within(menu)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Send email', 'Move to stage', 'Disqualify', 'Follow'])
    fireEvent.click(within(list).getByRole('option', { name: 'Offer' }))
    await screen.findByText('2 candidates moved to Offer')
    expect(stageOf).toEqual({ a1: 'offer', a2: 'offer', a3: 'interview' })
    press('Undo')
    await screen.findByText('2 candidates moved back')
    expect(stageOf).toEqual({ a1: 'applied', a2: 'shortlisted', a3: 'interview' })
  })

  it('disqualifies everyone ticked without an email when told not to notify', async () => {
    await menuWithTicked(['Liam Chen', 'Sofia Martinez'], 'Liam Chen')
    press('Disqualify')
    const box = await dialog('Disqualification Reason 2 candidates')
    fireEvent.click(within(box).getByRole('combobox', { name: 'Disqualify candidate' }))
    fireEvent.click(await within(box).findByRole('option', { name: 'Position filled' }))
    fireEvent.click(within(box).getByRole('radio', { name: 'Don’t notify' }))
    fireEvent.click(within(box).getByRole('button', { name: 'Disqualify' }))
    await screen.findByText('2 candidates moved to Disqualified')
    const sent = calls.findLast((call) => call.url === `${APPS}/bulk/stage`)!
    expect(sentJson(sent)).toMatchObject({ reason: 'position_filled', notify: false })
  })

  it('leaves out anyone disqualified already', async () => {
    stageOf.a3 = 'disqualified'
    renderPage()
    await screen.findByRole('button', { name: 'Nia Smith' })
    const tick = (name: RegExp) => fireEvent.click(screen.getByRole('checkbox', { name }))
    tick(/Nia Smith/)
    const bar = screen.getByRole('region', { name: 'Selected candidates' })
    expect(within(bar).queryByRole('button', { name: 'Disqualify' })).toBeNull()
    tick(/Liam Chen/)
    fireEvent.click(within(bar).getByRole('button', { name: 'Disqualify' }))
    const box = await dialog('Disqualification Reason 1 candidate')
    fireEvent.click(within(box).getByRole('combobox', { name: 'Disqualify candidate' }))
    fireEvent.click(await within(box).findByRole('option', { name: 'Position filled' }))
    fireEvent.click(within(box).getByRole('radio', { name: 'Don’t notify' }))
    fireEvent.click(within(box).getByRole('button', { name: 'Disqualify' }))
    await screen.findByText('1 candidate moved to Disqualified')
    const sent = calls.findLast((call) => call.url === `${APPS}/bulk/stage`)!
    expect(sentJson<{ application_ids: string[] }>(sent).application_ids).toHaveLength(1)
  })

  it('the menu of a row that isn’t ticked is still for that one', async () => {
    const list = await menuWithTicked(['Liam Chen', 'Sofia Martinez'], 'Nia Smith')
    fireEvent.click(within(list).getByRole('option', { name: 'Shortlisted' }))
    await screen.findByText('Nia moved to Shortlisted')
    expect(stageOf).toEqual({ a1: 'applied', a2: 'shortlisted', a3: 'shortlisted' })
  })
})
