import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState, type ComponentProps, type ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  CandidateCommunications,
  type Forwards,
} from '@/components/applications/candidate-communications'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'
import type { RenderOptions } from '@testing-library/react'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

let calls: FakeRequest[] = []
let status = 'sent'
let answer = 200
const onNotify = vi.fn()
const onToast = vi.fn()

beforeEach(() => {
  status = 'sent'
  answer = 200
  onNotify.mockClear()
  onToast.mockClear()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  calls = fakeFetch(({ url }) => {
    if (url === '/hiring/me') return json({ data: { user_id: 'u1', permissions: [] } })
    if (url === '/hiring/people')
      return json({
        data: [
          { user_id: 'u1', name: 'Jerry Ol', email: 'jerry@open.hr' },
          { user_id: 'u2', name: 'Grace Kim', email: 'grace@open.hr' },
        ],
      })
    if (url.endsWith('/forward')) return json({ data: {} }, answer)
    if (url.endsWith('/emails'))
      return json({
        data: [{ id: 'm1', subject: 'Hello', body: 'Hi Anna', status, created_at: '2026-12-30' }],
      })
    return json({ data: [] })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** The panel, which keeps what is being forwarded. */
function Panel(props: ComponentProps<typeof CandidateCommunications>): ReactElement {
  const [forwards, setForwards] = useState<Forwards>({})
  return <CandidateCommunications {...props} forwards={forwards} onForwards={setForwards} />
}

async function show(canForward = true, options?: RenderOptions) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Panel
        jobId="j1"
        appId="a1"
        candidateName="Anna Bell"
        jobTitle="Designer"
        canAct
        canOffer
        canForward={canForward}
        initialTab="emails"
        draft={null}
        withCcAndBcc={false}
        onCompose={vi.fn()}
        onCloseDraft={vi.fn()}
        onSent={vi.fn()}
        task={null}
        onTask={vi.fn()}
        onContract={vi.fn()}
        onNotify={onNotify}
        onToast={onToast}
        onError={vi.fn()}
      />
    </QueryClientProvider>,
    options,
  )
  await screen.findByRole('button', { name: 'Reply' })
}
const button = (name: string) => screen.queryByRole('button', { name })
const forwards = () => calls.filter((call) => call.url.endsWith('/forward'))

async function open() {
  await show()
  fireEvent.click(button('Forward')!)
  const card = await screen.findByRole('region', { name: 'Forward email' })
  const to = within(card).getByRole('combobox', { name: 'Forward to recipients' })
  // Typing suggests teammates, once the team has loaded.
  fireEvent.change(to, { target: { value: 'gr' } })
  await screen.findByRole('option', { name: /Grace Kim/ })
  fireEvent.change(to, { target: { value: '' } })
  const type = (value: string) => {
    fireEvent.change(to, { target: { value } })
    fireEvent.blur(to)
  }
  return {
    type,
    send: () => fireEvent.click(within(card).getByRole('button', { name: 'Send' })),
  }
}

describe('forwarding an email', () => {
  it('sends teammates the email, with a message', async () => {
    const { type, send } = await open()
    type('grace kim')
    fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), {
      target: { value: ' Look ' },
    })
    send()
    await waitFor(() => expect(onNotify).toHaveBeenCalledWith('Email forwarded to Grace Kim'))
    expect(forwards()[0]!.url).toBe('/jobs/j1/applications/a1/emails/m1/forward')
    expect(sentJson(forwards()[0]!)).toEqual({ user_ids: ['u2'], note: 'Look' })
    expect(screen.queryByRole('region', { name: 'Forward email' })).toBeNull()
  })

  it('is in the thread, over the email it passes on', async () => {
    await open()
    expect(screen.queryByRole('dialog')).toBeNull()
    const quoted = screen.getByRole('group', { name: 'Forwarded message' })
    expect(quoted).toHaveTextContent('From: Jerry Ol <jerry@open.hr>')
    expect(quoted).toHaveTextContent('Subject: Hello')
    expect(quoted).toHaveTextContent('To: Anna Bell')
    expect(quoted).toHaveTextContent('Hi Anna')
  })

  it('brings back what was written when the bin is undone', async () => {
    const { type } = await open()
    type('grace kim')
    fireEvent.click(button('Delete draft')!)
    expect(screen.queryByRole('region', { name: 'Forward email' })).toBeNull()
    act(() => onToast.mock.calls[0]![0].onUndo())
    expect(screen.getByRole('region', { name: 'Forward email' })).toHaveTextContent('Grace Kim')
  })

  it('goes to no one outside the team', async () => {
    const { type, send } = await open()
    type('someone@gmail.com')
    expect(screen.getByText('Choose someone on your team')).toBeInTheDocument()
    send()
    expect(forwards()).toHaveLength(0)
  })

  it('asks for a teammate when there is none', async () => {
    const { send } = await open()
    send()
    expect(screen.getByText('Add at least one teammate')).toBeInTheDocument()
    expect(forwards()).toHaveLength(0)
  })

  it('starts in the To field, and goes back to its button when closed', async () => {
    // As in development, where effects run twice.
    await show(true, { reactStrictMode: true })
    button('Forward')!.focus()
    fireEvent.click(button('Forward')!)
    expect(await screen.findByRole('combobox', { name: 'Forward to recipients' })).toHaveFocus()
    fireEvent.click(button('Delete draft')!)
    await waitFor(() => expect(button('Forward')).toHaveFocus())
  })

  it('stays open, and says so, when it could not be sent', async () => {
    answer = 500
    const { type, send } = await open()
    type('grace@open.hr')
    send()
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t forward this email')
    expect(onNotify).not.toHaveBeenCalled()
  })

  it('has no Forward on an email that hasn’t gone, or where the server can’t', async () => {
    status = 'scheduled'
    await show()
    expect(button('Forward')).toBeNull()
    cleanup()
    status = 'sent'
    await show(false)
    expect(button('Forward')).toBeNull()
  })
})
