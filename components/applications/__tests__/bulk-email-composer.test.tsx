import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'

import { BulkEmailComposer } from '../bulk-email-composer'
import { DisqualifyDialog } from '../disqualify-dialog'

import type { Applicant } from '@/lib/applications/api'
import type { ComponentProps, ReactElement } from 'react'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const TEMPLATE = {
  id: 't1',
  name: 'Next steps',
  subject: '{{job_title}}: next steps for {{first_name}}',
  body: 'Hi {{first_name}},\n\nThank you.',
}
const row = (id: string, name: string): Applicant =>
  ({ id, name, email: `${id}@example.test` }) as Applicant
const ROWS = [row('a1', 'Amara Okafor'), row('a2', 'Liam Chen'), row('a3', 'Zoe Hill')]

beforeEach(() => {
  vi.spyOn(requests, 'getEmailTemplates').mockResolvedValue([TEMPLATE] as never)
})

function wrap(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  client.setQueryData(queryKeys.hiringMe, { user_id: 'u1', company_name: 'Northwind' })
  client.setQueryData(queryKeys.people, [])
  client.setQueryData(queryKeys.job('j1'), { title: 'Designer' })
  client.setQueryData(queryKeys.stages('j1'), [])
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

/** As the page keeps it: a partly sent email leaves only those still waiting. */
function Page({
  onSent,
  rows = ROWS,
}: {
  onSent: () => void
  rows?: ReadonlyArray<Applicant>
}): ReactElement {
  const [left, setLeft] = useState(rows)
  return (
    <BulkEmailComposer
      jobId="j1"
      recipients={left}
      onRemove={(gone) => setLeft((current) => current.filter((row) => row !== gone))}
      onDiscard={() => {}}
      onSent={onSent}
      onPartlySent={setLeft}
      onToast={() => {}}
    />
  )
}

const pickTemplate = async () =>
  fireEvent.click(await screen.findByRole('button', { name: 'Next steps' }))
const send = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('emailing several candidates', () => {
  it('sends each one their own email, with their own name in it', async () => {
    const post = vi.spyOn(requests, 'sendApplicationEmail').mockResolvedValue({} as never)
    const onSent = vi.fn()
    wrap(<Page onSent={onSent} />)
    expect(screen.getByRole('textbox', { name: 'Subject' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Send 3 emails' })).toBeDisabled()
    await pickTemplate()
    send('Send 3 emails')
    await waitFor(() => expect(onSent).toHaveBeenCalledWith(undefined))
    expect(post.mock.calls.map(([, id, body]) => [id, body.subject, body.body])).toEqual([
      ['a1', 'Designer: next steps for Amara', 'Hi Amara,\n\nThank you.'],
      ['a2', 'Designer: next steps for Liam', 'Hi Liam,\n\nThank you.'],
      ['a3', 'Designer: next steps for Zoe', 'Hi Zoe,\n\nThank you.'],
    ])
  })

  it('minimised, rests on the card’s bottom line; open, it floats over it', () => {
    wrap(<Page onSent={vi.fn()} />)
    const dock = screen.getByRole('region', { name: 'New mail' }).parentElement
    // In the page's card, not the window, so it never covers the sidebar.
    expect(dock).toHaveClass('absolute', 'max-w-full', 'pb-[10.5px]')
    send('Minimise')
    expect(dock).not.toHaveClass('pb-[10.5px]')
    send('Open new mail')
    expect(dock).toHaveClass('pb-[10.5px]')
  })

  it('narrow, shows Templates as an icon, and the tools go above Send', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300)
    wrap(<Page onSent={vi.fn()} />)
    const templates = screen.getByRole('button', { name: 'Templates' })
    expect(templates).toHaveAttribute('aria-label', 'Templates')
    expect(templates.closest('.flex-wrap-reverse')).toContainElement(
      screen.getByRole('button', { name: 'Schedule' }),
    )
    fireEvent.click(templates)
    expect(screen.getByRole('option', { name: /Save as template/ })).toBeVisible()
    width.mockRestore()
    vi.unstubAllGlobals()
  })

  it('schedules them all for one time, and hands over what Undo needs', async () => {
    const post = vi
      .spyOn(requests, 'sendApplicationEmail')
      .mockImplementation((_job, id) => Promise.resolve({ id: `m-${id}` } as never))
    const onSent = vi.fn()
    wrap(<Page onSent={onSent} />)
    await pickTemplate()
    send('Schedule')
    fireEvent.click(screen.getByRole('option', { name: /^Monday morning/ }))
    send('Schedule 3 emails')
    await waitFor(() =>
      expect(onSent).toHaveBeenCalledWith({
        time: expect.stringMatching(/^Mon .* at 09:00$/),
        emails: ['a1', 'a2', 'a3'].map((appId) => ({
          appId,
          jobId: 'j1',
          messageId: `m-${appId}`,
        })),
        // As it was written, with its variables.
        kept: expect.objectContaining({ text: expect.objectContaining({ body: TEMPLATE.body }) }),
      }),
    )
    expect(new Set(post.mock.calls.map(([, , body]) => body.schedule_at)).size).toBe(1)
    expect(post.mock.calls[0]?.[2].schedule_at).toBeTruthy()
  })

  it('attaches a file to every email, and takes it back where the email fails', async () => {
    const upload = vi
      .spyOn(requests, 'uploadApplicationAttachment')
      .mockImplementation((_job, id) => Promise.resolve({ id: `file-${id}` } as never))
    const remove = vi.spyOn(requests, 'deleteApplicationAttachment').mockResolvedValue()
    const post = vi
      .spyOn(requests, 'sendApplicationEmail')
      .mockImplementation((_job, id) =>
        id === 'a2' ? Promise.reject(new Error('no')) : Promise.resolve({} as never),
      )
    const onSent = vi.fn()
    wrap(<Page onSent={onSent} />)
    await pickTemplate()
    const file = new File(['x'], 'brief.pdf', { type: 'application/pdf' })
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } })
    expect(screen.getByText('brief.pdf')).toBeInTheDocument()
    send('Send 3 emails')
    expect(await screen.findByRole('alert')).toHaveTextContent('1 of 3 emails didn’t send')
    expect(upload).toHaveBeenCalledTimes(3)
    expect(post.mock.calls[0]?.[2].attachment_ids).toEqual(['file-a1'])
    expect(remove.mock.calls).toEqual([['j1', 'a2', 'file-a2']])
    expect(onSent).not.toHaveBeenCalled()

    // Trying again is only for the one who didn't get it.
    post.mockClear()
    post.mockResolvedValue({} as never)
    send('Send')
    await waitFor(() => expect(onSent).toHaveBeenCalled())
    expect(post.mock.calls.map(([, id]) => id)).toEqual(['a2'])
  })
})

describe('who a group email goes to', () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, index) => row(`m${index + 1}`, `Person ${index + 1}`))
  const names = () => screen.getAllByRole('button', { name: /^Remove Person/ }).length

  it('lists everyone up to 20, and the rest on asking', () => {
    wrap(<Page onSent={() => {}} rows={many(20)} />)
    expect(names()).toBe(20)
    expect(screen.queryByRole('button', { name: /more$/ })).toBeNull()
    cleanup()
    wrap(<Page onSent={() => {}} rows={many(23)} />)
    expect(names()).toBe(20)
    fireEvent.click(screen.getByRole('button', { name: 'and 3 more' }))
    expect(names()).toBe(23)
    expect(screen.getByRole('button', { name: 'Remove Person 21' })).toHaveFocus()
  })

  it('leaves out whoever is removed, down to the last one', async () => {
    const post = vi.spyOn(requests, 'sendApplicationEmail').mockResolvedValue({} as never)
    const onSent = vi.fn()
    wrap(<Page onSent={onSent} />)
    await pickTemplate()
    fireEvent.click(screen.getByRole('button', { name: 'Remove Zoe Hill' }))
    // Focus stays in the list, on who is left.
    expect(screen.getByRole('button', { name: 'Remove Liam Chen' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Send 2 emails' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Remove Amara Okafor' }))
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
    expect(screen.getByRole('group', { name: 'To recipients' })).toHaveFocus()
    send('Send')
    await waitFor(() => expect(onSent).toHaveBeenCalled())
    expect(post.mock.calls.map(([, id]) => id)).toEqual(['a2'])
  })
})

// Disqualified from Table (Figma 11311:249969).
describe('disqualifying from the table', () => {
  function renderDialog(props: Partial<ComponentProps<typeof DisqualifyDialog>> = {}) {
    const onConfirm = vi.fn()
    wrap(
      <DisqualifyDialog
        jobId="j1"
        name="2 candidates"
        recipients={ROWS.slice(0, 2)}
        pending={false}
        onCancel={() => {}}
        onConfirm={onConfirm}
        {...props}
      />,
    )
    return onConfirm
  }

  async function pickReason(name: string) {
    fireEvent.click(screen.getByLabelText('Disqualify candidate'))
    fireEvent.click(await screen.findByRole('option', { name }))
  }
  const button = (name: string) => screen.getByRole('button', { name })

  it('asks why, then writes each candidate their own email', async () => {
    const onConfirm = renderDialog()
    await pickReason('Duplicate application')
    fireEvent.click(button('Review email'))
    expect(screen.getByRole('dialog', { name: 'Disqualification email' })).toBeInTheDocument()
    expect(screen.getByText('Reason: Duplicate application')).toBeInTheDocument()
    expect(button('Disqualify & send')).toBeDisabled()
    await pickTemplate()
    // Back and forth keeps what was written.
    fireEvent.click(button('Back'))
    expect(screen.getByLabelText('Disqualify candidate')).toHaveTextContent('Duplicate application')
    fireEvent.click(button('Review email'))
    fireEvent.click(button('Disqualify & send'))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    const decision = onConfirm.mock.calls[0]?.[0] as {
      reason: string
      sendEmail: boolean
      messages: ReadonlyMap<string, { body: string }>
    }
    expect(decision).toMatchObject({ reason: 'duplicate', sendEmail: true })
    expect([...decision.messages].map(([id, message]) => [id, message.body])).toEqual([
      ['a1', 'Hi Amara,\n\nThank you.'],
      ['a2', 'Hi Liam,\n\nThank you.'],
    ])
  })

  it('lists Figma’s reasons under their groups', async () => {
    renderDialog()
    fireEvent.click(screen.getByLabelText('Disqualify candidate'))
    expect(await screen.findAllByRole('option')).toHaveLength(16)
    for (const title of ['Not a match', 'Withdrew', 'Role closed'])
      expect(screen.getByText(title)).toBeInTheDocument()
  })

  it('“Don’t notify” disqualifies straight away, with no email', async () => {
    const onConfirm = renderDialog()
    await pickReason('Unresponsive')
    fireEvent.click(screen.getByRole('radio', { name: 'Don’t notify' }))
    fireEvent.click(button('Disqualify'))
    expect(onConfirm).toHaveBeenCalledWith({
      reason: 'unresponsive',
      note: '',
      sendEmail: false,
      messages: undefined,
    })
  })

  it.each(['Review email', 'Disqualify'])('“%s” with no reason says so', async (name) => {
    const onConfirm = renderDialog()
    if (name === 'Disqualify') fireEvent.click(screen.getByRole('radio', { name: 'Don’t notify' }))
    const field = screen.getByLabelText('Disqualify candidate')
    expect(field).not.toHaveAttribute('aria-invalid', 'true')
    expect(button(name)).toBeEnabled()
    fireEvent.click(button(name))
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('Select a reason')
    expect(field).toHaveFocus()
    expect(onConfirm).not.toHaveBeenCalled()
    await pickReason('Unresponsive')
    expect(field).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('needs a note for “Other”', async () => {
    renderDialog()
    await pickReason('Other (requires a note)')
    expect(screen.queryByText('Enter a note')).not.toBeInTheDocument()
    fireEvent.click(button('Review email'))
    expect(screen.getByText('Enter a note')).toBeInTheDocument()
    expect(screen.getByLabelText('Add a note')).toHaveFocus()
    fireEvent.change(screen.getByLabelText('Add a note'), { target: { value: 'Moved abroad' } })
    expect(screen.queryByText('Enter a note')).not.toBeInTheDocument()
    fireEvent.click(button('Review email'))
    expect(screen.getByRole('dialog', { name: 'Disqualification email' })).toBeInTheDocument()
  })

  it('never clips the reasons, or lets the note’s handle show through them', () => {
    renderDialog()
    const field = screen.getByLabelText('Disqualify candidate')
    const dialog = screen.getByRole('dialog')
    for (let el = field.parentElement; el && el !== dialog; el = el.parentElement)
      expect(el.className).not.toMatch(/overflow-/)
    const handle = dialog.querySelector('[data-resize-handle]')!
    expect(handle.parentElement).toHaveClass('isolate')
  })
})
