import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ComposerWindow, type EmailText } from '@/components/applications/email-composer'
import { EmailDialog } from '@/components/applications/email-dialog'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    fakeFetch(() => json({ data: [] })),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Dialog({ body = '' }: { body?: string }): ReactElement {
  const [text, setText] = useState<EmailText>({ subject: '', body })
  return (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EmailDialog title="Disqualification email" reason="Overqualified" onClose={() => {}}>
        <ComposerWindow
          jobId="j1"
          recipients={['Ana Diaz', 'Bo Lee']}
          data={{}}
          surface="plain"
          value={text}
          onValueChange={setText}
        />
      </EmailDialog>
    </QueryClientProvider>
  )
}

it('opens with the caret in Subject, and keeps it there while it is typed in', () => {
  render(<Dialog />)
  const subject = screen.getByRole('textbox', { name: 'Subject' })
  expect(document.activeElement).toBe(subject)

  fireEvent.change(subject, { target: { value: 'Your application' } })
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Subject' }))
})

it('has Figma’s padding: 8px round the card, 12px between its rows', () => {
  render(<Dialog />)
  const card = screen.getByRole('dialog').children[1]!
  expect([...card.classList]).toEqual(expect.arrayContaining(['p-[8px]', 'gap-[12px]']))
  expect([...card.children[0]!.classList]).toEqual(
    expect.arrayContaining(['px-[10px]', 'pt-[16px]', 'pb-[10px]']),
  )
})

it('stays the same height as text is added, which scrolls inside', () => {
  const { unmount } = render(<Dialog />)
  expect(screen.getByRole('textbox', { name: 'Message' })).toHaveClass('h-[176px]')
  unmount()
  render(<Dialog body="s" />)
  expect(screen.getByRole('textbox', { name: 'Message' })).toHaveClass(
    'h-[calc(176px-var(--banner,0px))]',
    'overflow-y-auto',
  )
})

it('gives the warning banner its room out of the message', () => {
  const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(30)
  render(<Dialog body="Hi {{booking_link}}" />)
  const area = screen
    .getByRole('textbox', { name: 'Message' })
    .closest<HTMLElement>('.group\\/message')!
  expect(area.style.getPropertyValue('--banner')).toBe('36px')
  height.mockRestore()
})

it('shows there is more of a long message until it is scrolled to the end', () => {
  const inner = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(300)
  const outer = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(176)
  render(<Dialog body="A long one" />)
  const box = screen.getByRole('textbox', { name: 'Message' })
  const area = box.closest('.group\\/message')
  expect(area).toHaveAttribute('data-more')
  box.scrollTop = 124
  fireEvent.scroll(box)
  expect(area).not.toHaveAttribute('data-more')
  inner.mockRestore()
  outer.mockRestore()
})
