import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CandidateNotes } from '@/components/applications/candidate-notes'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'
import { NO_DRAFTS, type NoteDrafts } from '@/lib/applications/note-text'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

const NOTES = '/jobs/j1/applications/a1/notes'
const note = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  author_id: 'u1',
  body: `Note ${id}`,
  mine: true,
  created_at: '2026-12-09T10:00:00Z',
  updated_at: '2026-12-09T10:00:00Z',
  ...extra,
})

let calls: FakeRequest[] = []
let notes: Record<string, unknown>[] = []
let full = true
let failing = false
let toasts: Omit<JobToastState, 'id'>[] = []

beforeEach(() => {
  notes = []
  full = true
  failing = false
  toasts = []
  calls = fakeFetch((request) => {
    if (request.method !== 'get' && failing) return json({ error: { message: 'No' } }, 500)
    if (request.url === NOTES && request.method === 'get')
      return json({ data: notes, meta: { full } })
    if (request.url === '/hiring/me') return json({ data: { user_id: 'u1', permissions: [] } })
    if (request.url === '/hiring/people')
      return json({
        data: [
          { user_id: 'u1', name: 'Jerry Demo' },
          { user_id: 'u2', name: 'Alice Morgan', team: 'People' },
        ],
      })
    if (request.url === '/jobs/j1/members')
      return json({ data: [{ user_id: 'u2', role: 'hiring_manager' }] })
    return json({ data: note('n') })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Notes({ canModerate = false }: { canModerate?: boolean }) {
  const [drafts, setDrafts] = useState<NoteDrafts>(NO_DRAFTS)
  return (
    <CandidateNotes
      jobId="j1"
      appId="a1"
      canModerate={canModerate}
      drafts={drafts}
      onDrafts={setDrafts}
      onToast={(toast) => toasts.push(toast)}
      onError={() => {}}
    />
  )
}
function show(canModerate = false) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Notes canModerate={canModerate} />
    </QueryClientProvider>,
  )
}
const field = () => screen.getByRole<HTMLTextAreaElement>('textbox')
function type(text: string) {
  field().focus()
  fireEvent.change(field(), { target: { value: text } })
}
const writes = (method: string) => calls.filter((call) => call.method === method)

describe('writing a note', () => {
  it('starts empty, mentions a teammate with the keyboard, and posts who it was', async () => {
    show()
    expect(await screen.findByText('Add a note or comment')).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled()
    await waitFor(() => expect(field().placeholder).toMatch(/Use @/))
    type('Ask @al')
    // Never yourself: there's no one to tell.
    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining('Alice · Hiring manager'),
    ])
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(field().value).toBe('Ask @Alice ')
    expect(document.querySelector('[data-mention="u2"]')).toHaveTextContent('@Alice')
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))
    await waitFor(() => expect(writes('post')).toHaveLength(1))
    expect(sentJson(writes('post')[0]!)).toMatchObject({
      body: 'Ask @Alice',
      visibility: 'everyone',
      mentions: [{ user_id: 'u2', name: 'Alice' }],
    })
  })

  it('Undo takes the note away and puts its words back in the field', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
    type('Strong')
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))
    await waitFor(() => expect(toasts.at(-1)?.message).toBe('Note added'))
    expect(screen.queryByRole('textbox')).toBeNull()
    toasts.at(-1)?.onUndo?.()
    await waitFor(() => expect(field().value).toBe('Strong'))
    expect(writes('delete').map((call) => call.url)).toEqual([`${NOTES}/n`])
  })

  it('keeps the text when posting fails, and Retry sends it again', async () => {
    failing = true
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
    type('Strong')
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))
    const retry = await screen.findByRole('button', { name: 'Retry' })
    expect(field().value).toBe('Strong')
    failing = false
    fireEvent.click(retry)
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull())
  })

  it('without the extras, offers and sends only text', async () => {
    full = false
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
    expect(screen.queryByRole('button', { name: 'Attach files' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Who can see/ })).toBeNull()
    type('Ask @al')
    expect(screen.queryByRole('option')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))
    await waitFor(() => expect(writes('post')).toHaveLength(1))
    expect(sentJson(writes('post')[0]!)).toEqual({ body: 'Ask @al' })
  })
})

describe('the list', () => {
  it('puts unread notes above Recent and marks them read once', async () => {
    notes = [note('new', { mine: false, author_id: 'u2', unread: true }), note('old')]
    show()
    expect(await screen.findByText('New note:')).toBeInTheDocument()
    const recent = screen.getByText('Recent')
    const follows = Node.DOCUMENT_POSITION_FOLLOWING
    expect(screen.getByText('Note new').compareDocumentPosition(recent) & follows).toBeTruthy()
    expect(recent.compareDocumentPosition(screen.getByText('Note old')) & follows).toBeTruthy()
    await waitFor(() =>
      expect(calls.filter((call) => call.url === `${NOTES}/read`)).toHaveLength(1),
    )
  })

  it('every note is plain at rest, with its fill on hover and while its menu is open', async () => {
    notes = [note('b', { unread: true, author_id: 'u2', mine: false }), note('a')]
    show()
    for (const row of await screen.findAllByRole('article')) {
      expect(row).not.toHaveClass('bg-bg-transparent-lighter')
      expect(row).toHaveClass(
        'hover:bg-bg-transparent-lighter',
        'has-aria-expanded:bg-bg-transparent-lighter',
      )
    }
  })

  it("only an admin can delete someone else's, and nobody edits it", async () => {
    notes = [note('n', { mine: false, author_id: 'u2' })]
    show()
    await screen.findByText('Note n')
    expect(screen.queryByRole('button', { name: 'Note options' })).toBeNull()
    cleanup()
    show(true)
    fireEvent.click(await screen.findByRole('button', { name: 'Note options' }))
    expect(screen.queryByRole('option', { name: 'Edit' })).toBeNull()
    fireEvent.click(screen.getByRole('option', { name: 'Delete' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Alice will be notified')
  })

  it('edits in place, and Undo puts the old text back', async () => {
    notes = [note('n')]
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Note options' }))
    fireEvent.click(screen.getByRole('option', { name: 'Edit' }))
    type('Better')
    fireEvent.click(screen.getByRole('button', { name: 'Save Edit' }))
    await waitFor(() => expect(toasts[0]?.message).toBe('Edit saved'))
    toasts[0]?.onUndo?.()
    await waitFor(() => expect(writes('patch')).toHaveLength(2))
    expect(writes('patch').map((call) => sentJson<{ body: string }>(call).body)).toEqual([
      'Better',
      'Note n',
    ])
  })

  it.each([true, false])('deletes; Undo only where the server can (%s)', async (extras) => {
    full = extras
    notes = [note('n')]
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Note options' }))
    fireEvent.click(screen.getByRole('option', { name: 'Delete' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(toasts[0]?.message).toBe('Note deleted'))
    expect(Boolean(toasts[0]?.onUndo)).toBe(extras)
  })

  it('a posted file can be downloaded, not removed', async () => {
    notes = [
      note('n', {
        attachments: [
          { id: 'f', filename: 'CV.pdf', content_type: 'application/pdf', size_bytes: 9 },
        ],
      }),
    ]
    show()
    expect(await screen.findByRole('button', { name: 'Download CV.pdf' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove CV.pdf' })).toBeNull()
  })
})
