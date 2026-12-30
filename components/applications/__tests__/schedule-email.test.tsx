import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EmailComposer, type KeptEmail } from '@/components/applications/email-composer'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'
import { sendPresets } from '@/lib/applications/send-later'
import { browserZone } from '@/lib/applications/time'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

let calls: FakeRequest[] = []
const onSent = vi.fn()
const onDiscard = vi.fn()

beforeEach(() => {
  onSent.mockClear()
  onDiscard.mockClear()
  calls = fakeFetch(({ url }) => {
    if (url === '/hiring/me') return json({ data: { user_id: 'u1', permissions: [] } })
    if (url === '/jobs/j1') return json({ data: { id: 'j1', title: 'Designer' } })
    return json({ data: [] })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function show(kept?: Partial<KeptEmail>) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EmailComposer
        jobId="j1"
        appId="a1"
        candidateName="Anna Bell"
        withCcAndBcc={false}
        surface="card"
        kept={
          {
            text: { subject: 'Hello', body: 'Hi there' },
            cc: [],
            bcc: [],
            sendAt: null,
            signature: null,
            files: [],
            ...kept,
          } as KeptEmail
        }
        onSent={onSent}
        onDiscard={onDiscard}
        onToast={() => {}}
      />
    </QueryClientProvider>,
  )
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const option = (name: RegExp) => screen.getByRole('option', { name })
const posted = () =>
  calls.filter((call) => call.method === 'post' && call.url.endsWith('/emails')).map(sentJson)

describe('scheduling an email', () => {
  it('sends at a quick time, and says when', async () => {
    const { at } = sendPresets()[0]!
    show()
    fireEvent.click(button('Schedule'))
    fireEvent.click(option(/^Tomorrow morning/))
    expect(screen.queryByRole('listbox', { name: 'Schedule send' })).toBeNull()
    expect(button(/^Change send time: .* at 09:00$/)).toBeInTheDocument()
    fireEvent.click(button('Send later'))
    await waitFor(() => expect(onSent).toHaveBeenCalled())
    expect(posted()).toMatchObject([{ subject: 'Hello', schedule_at: at }])
    expect(onSent.mock.calls[0]![0]).toMatch(/^Email to Anna Bell scheduled for .* at 09:00$/)
  })

  it('goes back to sending now', async () => {
    show()
    fireEvent.click(button('Schedule'))
    expect(screen.queryByRole('option', { name: /schedule$/ })).toBeNull()
    fireEvent.click(option(/^Monday morning/))
    fireEvent.click(button(/^Change send time/))
    expect(option(/^Monday morning/)).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(option(/^Don’t schedule/))
    expect(button('Schedule')).toBeInTheDocument()
    fireEvent.click(button('Send'))
    await waitFor(() => expect(posted()).toHaveLength(1))
    expect(posted()[0]).not.toHaveProperty('schedule_at')
  })

  it('takes a time of its own, and refuses one it cannot read', () => {
    show()
    fireEvent.click(button('Schedule'))
    fireEvent.click(option(/^Custom date/))
    expect(screen.getByRole('gridcell', { selected: true })).toHaveFocus()
    const hour = screen.getByRole('textbox', { name: 'Hour' })
    fireEvent.change(hour, { target: { value: '' } })
    expect(screen.getByText('Pick a date and a time.')).toBeInTheDocument()
    expect(button('Set time')).toBeDisabled()
    fireEvent.change(hour, { target: { value: '10' } })
    fireEvent.click(button('Set time'))
    expect(button(/^Change send time: .* at 10:00$/)).toBeInTheDocument()
    fireEvent.click(button(/^Change send time/))
    expect(option(/^Custom date/)).toHaveAttribute('aria-selected', 'true')
  })

  it('does not send one whose time went by while it was open', () => {
    show({ sendAt: { at: '2020-01-01T09:00:00.000Z', zone: browserZone() } })
    fireEvent.click(button('Send later'))
    expect(screen.getByRole('alert')).toHaveTextContent('That time has passed')
    expect(posted()).toEqual([])
  })

  it('keeps the time in a deleted draft', () => {
    const sendAt = { at: sendPresets()[1]!.at, zone: browserZone() }
    show({ sendAt })
    fireEvent.click(button('Delete draft'))
    expect(onDiscard.mock.calls[0]![0]).toMatchObject({ sendAt })
  })
})
