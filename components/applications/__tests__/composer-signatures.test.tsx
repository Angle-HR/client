import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EmailComposer, type KeptEmail } from '@/components/applications/email-composer'
import { EmailDialog } from '@/components/applications/email-dialog'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

/** The uploads under way: the test says how far they are and how they end. */
let uploads: Array<{
  signal?: AbortSignal
  progress: (percent: number) => void
  end: (response: Response) => void
}> = []
vi.mock('@/config/upload-fetch', () => ({
  uploadFetch: (_url: string, init: { signal?: AbortSignal }, progress: (n: number) => void) =>
    new Promise<Response>((end, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('x', 'AbortError')))
      uploads.push({ signal: init.signal, progress, end })
    }),
}))

const LIST = '/hiring/signatures'
type Row = { id: string; name: string; html: string; is_default: boolean }
let rows: Row[] | null = []
let deleted: Row[] = []
let calls: FakeRequest[] = []
let toasts: Omit<JobToastState, 'id'>[] = []
let kept: KeptEmail | null | undefined
/** Whether there is a template to start from. */
let starters = false

const row = (id: string, name: string, is_default = false): Row => ({
  id,
  name,
  html: `<p>${name} text</p>`,
  is_default,
})

beforeEach(() => {
  rows = []
  starters = false
  deleted = []
  toasts = []
  uploads = []
  kept = undefined
  calls = fakeFetch((request) => {
    const { url, method } = request
    if (url.startsWith(LIST)) {
      if (!rows) return json({}, 404)
      const id = url.split('/')[3]
      if (url.endsWith('/restore')) rows.push(...deleted.splice(0))
      else if (method === 'delete') {
        deleted = rows.filter((item) => item.id === id)
        rows = rows.filter((item) => item.id !== id)
      } else if (method !== 'get') {
        const body = sentJson<Partial<Row>>(request)
        if (body.is_default) rows = rows.map((item) => ({ ...item, is_default: false }))
        const saved = {
          ...(rows.find((item) => item.id === id) ?? row(`s${rows.length + 1}`, '')),
          ...body,
        }
        rows = id ? rows.map((item) => (item.id === id ? saved : item)) : [...rows, saved]
        return json({ data: saved })
      }
      return json({ data: rows })
    }
    if (url === '/hiring/email-templates' && starters)
      return json({ data: [{ id: 't1', name: 'Next steps', subject: 'Next', body: 'Hi' }] })
    if (url === '/hiring/me') return json({ data: { user_id: 'u1', permissions: [] } })
    if (url === '/hiring/people') return json({ data: [{ user_id: 'u1', name: 'Jerry Demo' }] })
    if (url === '/jobs/j1') return json({ data: { id: 'j1', title: 'Designer' } })
    return json({ data: [] })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Composer({ first }: { first?: KeptEmail }) {
  const [open, setOpen] = useState(true)
  return open ? (
    <EmailComposer
      jobId="j1"
      appId="a1"
      candidateName="Anna Bell"
      withCcAndBcc={false}
      surface="card"
      kept={first}
      onSent={() => setOpen(false)}
      onDiscard={(next) => {
        kept = next
        setOpen(false)
      }}
      onToast={(toast) => toasts.push(toast)}
    />
  ) : null
}
function show(first?: KeptEmail) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Composer first={first} />
    </QueryClientProvider>,
  )
}
/** Writes in the message, over its signature. */
function write(text: string): HTMLElement {
  const message = screen.getByRole('textbox', { name: 'Message' })
  message.prepend(text)
  fireEvent.input(message)
  return message
}
const select = (from: Node, start: number, to: Node, end: number) => {
  const range = document.createRange()
  range.setStart(from, start)
  range.setEnd(to, end)
  window.getSelection()?.removeAllRanges()
  window.getSelection()?.addRange(range)
}
/** A key the browser would act on: whether it still does. */
const press = (box: HTMLElement, inputType: string) =>
  fireEvent(box, new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true }))
const sentEmail = async () => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), { target: { value: 'Hi' } })
  fireEvent.click(button('Send'))
  return waitFor(() => {
    const sent = calls.find((call) => call.method === 'post' && call.url.endsWith('/emails'))
    return sentJson(sent!)
  })
}
const type = (box: HTMLElement, html: string) => {
  box.innerHTML = html
  fireEvent.input(box)
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
/** Opens the dialog, once the signatures are there. */
async function openDialog(): Promise<HTMLElement> {
  await waitFor(() => {
    fireEvent.click(button('Signature'))
    expect(screen.getByRole('dialog', { name: 'Signatures' })).toBeInTheDocument()
  })
  return screen.getByRole('dialog', { name: 'Signatures' })
}

describe('signatures', () => {
  it('writes the first one, which becomes the default and ends the email', async () => {
    show()
    const dialog = await openDialog()
    expect(within(dialog).getByText('No email signatures')).toBeInTheDocument()
    fireEvent.click(button('Create first signature'))
    expect(screen.getByText('Default')).toBeInTheDocument()
    // Nothing filled in: it says what is missing and saves nothing.
    fireEvent.click(button('Save'))
    expect(screen.getByText('Enter a signature name')).toBeInTheDocument()
    expect(screen.getByText('Write your signature or add a picture')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Signature name'), { target: { value: 'Short' } })
    type(screen.getByRole('textbox', { name: 'Signature' }), '<p><b>Jo</b> openhr.com www.a.co</p>')
    fireEvent.click(button('Save'))
    await waitFor(() => expect(toasts[0]?.message).toBe('Signature saved'))
    const post = calls.find((call) => call.method === 'post' && call.url === LIST)
    expect(sentJson(post!)).toMatchObject({ name: 'Short', is_default: true })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByRole('link', { name: 'www.a.co' })).toBeInTheDocument()
    toasts[0]?.onUndo?.()
    await waitFor(() => expect(rows).toEqual([]))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'www.a.co' })).toBeNull())
  })

  it('starts a new email with the default one, sends it, and can remove it and add it again', async () => {
    rows = [row('s1', 'Long'), row('s2', 'Short', true)]
    show()
    expect(await screen.findByText('Short text')).toBeInTheDocument()
    write('Hello')
    expect(await sentEmail()).toEqual({
      subject: 'Hi',
      body: 'Hello',
      signature_html: '<p>Short text</p>',
    })
    cleanup()
    show()
    await screen.findByText('Short text')
    expect(screen.queryByRole('button', { name: 'Add signature' })).toBeNull()
    fireEvent.click(button('Remove signature'))
    // Its room is kept, but it isn't shown or sent.
    expect(screen.getByText('Short text').closest('.invisible')).not.toBeNull()
    await waitFor(() => expect(button('Add signature')).toHaveFocus())
    fireEvent.click(button('Add signature'))
    expect(screen.getByText('Short text').closest('.invisible')).toBeNull()
    expect(button('Remove signature')).toBeInTheDocument()
  })

  it('has its delete button centred on its top right corner', async () => {
    rows = [row('s1', 'Short', true)]
    show()
    const box = (await screen.findByText('Short text')).parentElement!
    const at = { offsetLeft: -8, offsetTop: 32, offsetWidth: 100 }
    for (const [key, value] of Object.entries(at)) Object.defineProperty(box, key, { value })
    write('Hello')
    const bin = button('Remove signature')
    expect(bin).toHaveClass('-translate-x-1/2', '-translate-y-1/2')
    expect(bin.style).toMatchObject({ left: '92px', top: '32px' })
  })

  it('is in the message, and is changed there for this email alone', async () => {
    rows = [row('s1', 'Short', true)]
    show()
    const words = await screen.findByText('Short text')
    const message = screen.getByRole('textbox', { name: 'Message' })
    expect(message).toContainElement(words)
    write('Hello')
    words.textContent = 'Short words'
    fireEvent.input(message)
    expect(await sentEmail()).toEqual({
      subject: 'Hi',
      body: 'Hello',
      signature_html: '<p>Short words</p>',
    })
    expect(rows![0]!.html).toBe('<p>Short text</p>')
  })

  it('goes when its words are deleted, and comes back with an undo', async () => {
    rows = [row('s1', 'Short', true)]
    show()
    const words = await screen.findByText('Short text')
    const message = write('Hello')
    const box = words.parentElement!
    words.remove()
    fireEvent.input(message)
    expect(button('Add signature')).toBeInTheDocument()
    // The browser's undo puts the same words back.
    box.append(words)
    fireEvent.input(message)
    expect(screen.queryByRole('button', { name: 'Add signature' })).toBeNull()
    expect(message).toContainElement(screen.getByText('Short text'))
  })

  it('never runs into the message when something is deleted', async () => {
    rows = [row('s1', 'Short', true)]
    show()
    const words = (await screen.findByText('Short text')).firstChild!
    const message = write('Hello')
    const hello = message.firstChild!
    // At the edge between them, nothing is taken out.
    select(words, 0, words, 0)
    expect(press(message, 'deleteContentBackward')).toBe(false)
    select(hello, 5, hello, 5)
    expect(press(message, 'deleteContentForward')).toBe(false)
    // Inside either, it is the browser's.
    select(words, 2, words, 2)
    expect(press(message, 'deleteContentBackward')).toBe(true)
    // Bold is for the signature alone.
    expect(press(message, 'formatBold')).toBe(true)
    select(hello, 0, hello, 5)
    expect(press(message, 'formatBold')).toBe(false)
    // Across the two, each keeps what is left of its own.
    select(hello, 4, words, 6)
    expect(press(message, 'deleteContentBackward')).toBe(false)
    expect(await sentEmail()).toEqual({
      subject: 'Hi',
      body: 'Hell',
      signature_html: '<p>text</p>',
    })
  })

  it('scrolls with the message in a dialog, as part of the email', async () => {
    rows = [row('s1', 'Short', true)]
    starters = true
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <EmailDialog title="Follow up email" onClose={() => {}}>
          <Composer />
        </EmailDialog>
      </QueryClientProvider>,
    )
    const signature = await screen.findByText('Short text')
    const message = screen.getByRole('textbox', { name: 'Message' })
    const box = message.closest('.overflow-y-auto')
    expect(box).toContainElement(signature)

    // In the message, with the templates after it.
    const templates = await screen.findByRole('list', { name: 'Start from a template' })
    const after = Node.DOCUMENT_POSITION_FOLLOWING
    expect(message).toContainElement(signature)
    expect(signature.compareDocumentPosition(templates) & after).toBeTruthy()

    // A click in the empty room under it writes on in the message.
    fireEvent.mouseDown(box!)
    expect(message).toHaveFocus()
  })

  it('opens Templates held by its bottom edge, so a search keeps it on its button', async () => {
    show()
    const templates = button('Templates')
    const top = 600
    templates.getBoundingClientRect = () => new DOMRect(300, top, 90, 24)
    fireEvent.click(templates)
    const panel = document.querySelector('[data-floating-panel]')!.closest<HTMLElement>('.fixed')!
    expect(panel.style.bottom).toBe(`${window.innerHeight - top + 4}px`)
    expect(panel.style.top).toBe('')
  })

  it('sends no signature once it is removed', async () => {
    rows = [row('s1', 'Short', true)]
    show()
    await screen.findByText('Short text')
    fireEvent.click(button('Remove signature'))
    fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), { target: { value: 'Hi' } })
    const message = screen.getByRole('textbox', { name: 'Message' })
    message.textContent = 'Hello'
    fireEvent.input(message)
    fireEvent.click(button('Send'))
    await waitFor(() => {
      const sent = calls.find((call) => call.method === 'post' && call.url.endsWith('/emails'))
      expect(sentJson(sent!)).toEqual({ subject: 'Hi', body: 'Hello' })
    })
  })

  it('asks before edits are lost, by closing or by going to another', async () => {
    rows = [row('s1', 'Long'), row('s2', 'Short', true)]
    show()
    await screen.findByText('Short text')
    await openDialog()
    // The one the email uses is open, with nothing to save yet.
    expect(screen.getByLabelText('Signature name')).toHaveValue('Short')
    expect(button('Save changes')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Set as default' })).toBeNull()
    fireEvent.change(screen.getByLabelText('Signature name'), { target: { value: 'Shorter' } })
    fireEvent.click(button('Long'))
    expect(screen.getByText('Discard Signature?')).toBeInTheDocument()
    fireEvent.click(button('Keep editing'))
    expect(screen.getByLabelText('Signature name')).toHaveValue('Shorter')
    fireEvent.click(button('Long'))
    fireEvent.click(button('Discard'))
    expect(screen.getByLabelText('Signature name')).toHaveValue('Long')
    expect(button('Set as default')).toBeInTheDocument()
  })

  it("does what each row's menu says", async () => {
    rows = [row('s1', 'Long'), row('s2', 'Short', true)]
    show()
    await screen.findByText('Short text')
    await openDialog()
    const pick = async (of: string, action: string) => {
      fireEvent.click(await screen.findByRole('button', { name: `More options for ${of}` }))
      fireEvent.click(await screen.findByRole('option', { name: action }))
      await waitFor(() => expect(screen.queryByRole('option')).toBeNull())
    }
    await pick('Long', 'Set as default')
    await waitFor(() => expect(rows?.find((item) => item.id === 's1')?.is_default).toBe(true))
    await pick('Long', 'Duplicate')
    expect(await screen.findByRole('button', { name: /^Long\(copy\)/ })).toBeInTheDocument()
    await pick('Long(copy)', 'Delete')
    await waitFor(() => expect(toasts.at(-1)?.message).toBe('Signature deleted'))
    toasts.at(-1)?.onUndo?.()
    await screen.findByRole('button', { name: 'More options for Long(copy)' })
    await pick('Short', 'Use in this email')
    expect(screen.queryByRole('dialog', { name: 'Signatures' })).toBeNull()
    expect(screen.getByText('Short text')).toBeInTheDocument()
  })
})

describe('attachments', () => {
  const add = (...names: string[]) =>
    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: { files: names.map((name) => new File(['x'], name, { type: 'application/pdf' })) },
    })

  it('shows how far each is, then a chip to download or take off', async () => {
    show()
    add('a.pdf', 'b.pdf')
    await waitFor(() => expect(uploads).toHaveLength(2))
    uploads[0]!.progress(42)
    expect(await screen.findByText(/42%/)).toBeInTheDocument()
    // Each ends on its own, whichever is first.
    uploads[1]!.end(json({ data: { id: 'f2', filename: 'b.pdf' } }))
    expect(await screen.findByRole('button', { name: 'Download b.pdf' })).toBeInTheDocument()
    uploads[0]!.end(json({ data: { id: 'f1', filename: 'a.pdf' } }))
    expect(await screen.findByRole('button', { name: 'Download a.pdf' })).toBeInTheDocument()
    fireEvent.click(button('Remove a.pdf'))
    await waitFor(() =>
      expect(calls.some((c) => c.method === 'delete' && c.url.endsWith('/f1'))).toBe(true),
    )
  })

  it('stops one on its way, and offers a failed one again', async () => {
    show()
    add('a.pdf')
    await waitFor(() => expect(uploads).toHaveLength(1))
    fireEvent.click(button('Remove a.pdf'))
    expect(uploads[0]!.signal?.aborted).toBe(true)
    expect(screen.queryByRole('alert')).toBeNull()
    add('b.pdf')
    await waitFor(() => expect(uploads).toHaveLength(2))
    uploads[1]!.end(json({}, 500))
    fireEvent.click(await screen.findByRole('button', { name: 'Retry upload of b.pdf' }))
    await waitFor(() => expect(uploads).toHaveLength(3))
    uploads[2]!.end(json({ data: { id: 'f3', filename: 'b.pdf' } }))
    expect(await screen.findByRole('button', { name: 'Download b.pdf' })).toBeInTheDocument()
  })
})

describe('deleting the draft', () => {
  it('hands back what was written, and opens with it again', async () => {
    rows = [row('s1', 'Long', true)]
    show()
    await screen.findByText('Long text')
    fireEvent.click(button('Remove signature'))
    fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), { target: { value: 'Hi' } })
    fireEvent.click(button('Delete draft'))
    expect(kept).toMatchObject({ text: { subject: 'Hi' }, signature: null, files: [] })
    show(kept!)
    expect(screen.getByRole('textbox', { name: 'Subject' })).toHaveValue('Hi')
    // Still without the signature.
    expect(await screen.findByRole('button', { name: 'Add signature' })).toBeInTheDocument()
  })

  it('hands back nothing when nothing was written', () => {
    show()
    fireEvent.click(button('Delete draft'))
    expect(kept).toBeNull()
  })
})
