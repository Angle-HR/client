import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BookingLinkDialog } from '@/components/applications/events/booking-link-dialog'
import { EventsPane, type EventTask } from '@/components/applications/events/events-pane'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'
import { useApplicationInterviews } from '@/lib/queries'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

const LIST = '/jobs/j1/applications/a1/interviews'
const event = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Event ${id}`,
  type: 'interview',
  kind: 'video',
  status: 'scheduled',
  starts_at: '2099-01-05T10:00:00Z',
  ends_at: '2099-01-05T10:30:00Z',
  timezone: 'Europe/London',
  ...extra,
})

let calls: FakeRequest[] = []
let events: Record<string, unknown>[] = []
/** Booking links, hours and reminders: the mock has them, staging answers 404. */
let extras = false
let replyTo = 'hr@example.com'
let toasts: Omit<JobToastState, 'id'>[] = []

beforeEach(() => {
  events = []
  extras = false
  replyTo = 'hr@example.com'
  toasts = []
  calls = fakeFetch((request) => {
    const { url } = request
    if (/booking-links|availability/.test(url))
      return extras ? json({ data: url.endsWith('availability') ? null : [] }) : json({}, 404)
    if (url === LIST) return json({ data: request.method === 'get' ? events : event('new') })
    if (url.startsWith(LIST)) return json({ data: event('new') })
    if (url === '/hiring/me') return json({ data: { user_id: 'u1', permissions: [] } })
    if (url === '/hiring/email-settings') return json({ data: { reply_to: replyTo } })
    if (url === '/hiring/people') return json({ data: [{ user_id: 'u1', name: 'Jerry Demo' }] })
    return json({ data: [] })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Pane({ first }: { first: EventTask | null }) {
  const [task, setTask] = useState(first)
  const items = useApplicationInterviews('j1', 'a1')
  return (
    <EventsPane
      jobId="j1"
      appId="a1"
      candidateName="Sofia Martinez"
      jobTitle="Designer"
      canAct
      items={items.data}
      failed={null}
      empty={(create) => <button onClick={create}>Create an event</button>}
      withCcAndBcc={false}
      task={task}
      onTask={setTask}
      onToast={(toast) => toasts.push(toast)}
      onError={() => {}}
    />
  )
}
function show(task: EventTask | null = null) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Pane first={task} />
    </QueryClientProvider>,
  )
}
const writes = (method: string) =>
  calls.filter((call) => call.method === method && call.url.startsWith(LIST))

describe('the events list', () => {
  it('shows each section only when it has events, closed for past and cancelled', async () => {
    events = [event('a'), event('b', { status: 'cancelled' })]
    show()
    expect(await screen.findByRole('button', { name: 'Event a' })).toBeInTheDocument()
    expect(screen.getByText('Upcoming')).toBeInTheDocument()
    expect(screen.queryByText(/^Past/)).toBeNull()
    expect(screen.getByRole('button', { name: /Cancelled \(1\)/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('offers booking links and hours only where the server has them', async () => {
    events = [event('a')]
    show()
    await screen.findByRole('button', { name: 'Event a' })
    expect(screen.queryByRole('button', { name: 'Send booking link' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit availability' })).toBeNull()
    cleanup()
    extras = true
    show()
    expect(await screen.findByRole('button', { name: 'Send booking link' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit availability' })).toBeInTheDocument()
  })

  it('asks before cancelling, and Undo restores it', async () => {
    extras = true
    events = [event('a')]
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'More options for Event a' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Cancel event' }))
    expect(writes('post')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel event' }))
    await waitFor(() => expect(toasts[0]?.message).toBe('Event cancelled'))
    toasts[0]?.onUndo?.()
    await waitFor(() => expect(calls.some((call) => call.url === `${LIST}/a/restore`)).toBe(true))
  })
})

describe('a booking link’s address', () => {
  it('keeps the host fixed, and takes only the ending', () => {
    const onSave = vi.fn()
    render(
      <BookingLinkDialog
        mode="create"
        initial={{
          title: 'Interview',
          description: '',
          slug: 'northwind',
          provider: 'google_meet',
          duration_minutes: 30,
          buffer_minutes: 30,
        }}
        taken={['northwind-2']}
        saving={false}
        error=""
        onSave={onSave}
        onBack={() => {}}
        onClose={() => {}}
        onCopied={() => {}}
      />,
    )
    const field = screen.getByRole('textbox', { name: /^URL/ })
    expect(field).toHaveValue('northwind')
    expect(screen.getByText('book.tryopenhr.com/')).toBeInTheDocument()

    fireEvent.change(field, { target: { value: '' } })
    expect(screen.getByText('Enter an ending for the link')).toBeInTheDocument()

    // One they already use, whatever its capitals.
    fireEvent.change(field, { target: { value: 'Northwind-2' } })
    expect(screen.getByText('You already have a link with this ending')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save and continue' })).toBeDisabled()

    // The whole address pasted in leaves its ending.
    fireEvent.change(field, { target: { value: 'https://book.tryopenhr.com/northwind/design' } })
    fireEvent.blur(field)
    expect(field).toHaveValue('northwind/design')
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ slug: 'northwind/design' }))
  })
})

describe('the booking link’s Copy button', () => {
  it('turns into a tick once the link is copied, then back', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    const onCopied = vi.fn()
    render(
      <BookingLinkDialog
        mode="create"
        initial={{
          title: 'Interview',
          description: '',
          slug: 'northwind',
          provider: 'google_meet',
          duration_minutes: 30,
          buffer_minutes: 30,
        }}
        taken={[]}
        saving={false}
        error=""
        onSave={() => {}}
        onBack={() => {}}
        onClose={() => {}}
        onCopied={onCopied}
      />,
    )
    const copy = screen.getByRole('button', { name: 'Copy link' })
    expect(copy.querySelector('[data-copied="false"]')).not.toBeNull()
    fireEvent.click(copy)
    await waitFor(() => expect(copy.querySelector('[data-copied="true"]')).not.toBeNull())
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('northwind'))
    expect(onCopied).toHaveBeenCalledOnce()
    await waitFor(() => expect(copy.querySelector('[data-copied="false"]')).not.toBeNull(), {
      timeout: 2500,
    })
    vi.unstubAllGlobals()
  })
})

describe('the booking hours', () => {
  it('draws its tooltips over the page, so the list it scrolls in can’t cut them off', async () => {
    extras = true
    events = [event('a')]
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Edit availability' }))
    const add = (await screen.findAllByRole('button', { name: /^Add new time slot on/ }))[0]!
    fireEvent.pointerEnter(add.parentElement!)
    const shown = document.querySelector('[data-hover-tooltip]')
    expect(shown).toHaveTextContent('Add new time slot')
    expect(shown?.parentElement).toBe(document.body)
    expect(screen.getByRole('dialog', { name: /availability/ })).not.toContainElement(
      shown as HTMLElement,
    )
  })
})

describe('the event form', () => {
  it('sits under the heading and over the list, open or minimised', async () => {
    events = [event('a')]
    show()
    const row = await screen.findByRole('button', { name: 'Event a' })
    fireEvent.click(screen.getByRole('button', { name: 'Create event' }))
    const placed = () => {
      const form = screen.getByRole('region', { name: 'Create Event' })
      const after = (first: Element, second: Element) =>
        Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
      return after(screen.getByRole('heading', { name: 'Events' }), form) && after(form, row)
    }
    expect(placed()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Minimise' }))
    expect(placed()).toBe(true)
  })

  it('titles the event after its type until you write your own', async () => {
    show({ kind: 'form', mode: 'create' })
    const title = await screen.findByLabelText<HTMLInputElement>('Title')
    expect(title.value).toBe('Recruiter call with Sofia Martinez')
    fireEvent.click(screen.getByRole('radio', { name: 'Internal meeting' }))
    expect(title.value).toBe('Debrief: Sofia Martinez')
    fireEvent.change(title, { target: { value: 'Mine' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Interview' }))
    expect(title.value).toBe('Mine')
  })

  it('sends a call provider and guests only to a server that takes them', async () => {
    for (const has of [false, true]) {
      extras = has
      calls.length = 0
      toasts = []
      show({ kind: 'form', mode: 'create' })
      if (has) await waitFor(() => expect(calls.some((c) => /booking/.test(c.url))).toBe(true))
      fireEvent.click(await screen.findByRole('button', { name: 'Send invite' }))
      await waitFor(() => expect(toasts[0]?.message).toBe('Calendar Invite sent'))
      const sent = sentJson<Record<string, unknown>>(writes('post')[0]!)
      expect(sent).toMatchObject({ type: 'phone', invite: true })
      expect('provider' in sent, String(has)).toBe(has)
      expect('guest_emails' in sent, String(has)).toBe(has)
      cleanup()
    }
  })

  it('leaves the candidate out of an internal meeting’s people', async () => {
    events = [event('a', { type: 'internal', interviewer_ids: ['u1'] })]
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Event a' }))
    expect(screen.getByText('Jerry Demo')).toBeInTheDocument()
    expect(screen.queryByText('Sofia Martinez')).toBeNull()
  })

  it('sends the event once, closes, and says so with Undo', async () => {
    show({ kind: 'form', mode: 'create' })
    await screen.findByLabelText('Title')
    fireEvent.click(screen.getByRole('button', { name: 'Send invite' }))
    await waitFor(() => expect(toasts[0]?.message).toBe('Calendar Invite sent'))
    expect(writes('post')).toHaveLength(1)
    expect(sentJson(writes('post')[0]!)).toMatchObject({
      kind: 'phone',
      duration_minutes: 30,
    })
    expect(screen.queryByLabelText('Title')).toBeNull()
  })

  it('does not invite a candidate who would have nobody to reply to', async () => {
    replyTo = ''
    show({ kind: 'form', mode: 'create' })
    await screen.findByLabelText('Title')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send invite' })).toBeDisabled())
    fireEvent.click(screen.getByRole('radio', { name: 'Internal meeting' }))
    fireEvent.click(screen.getByRole('radio', { name: 'In person' }))
    fireEvent.change(screen.getByLabelText('Address'), { target: { value: 'Room 2' } })
    expect(screen.getByRole('button', { name: 'Send invite' })).toBeEnabled()
  })
})
