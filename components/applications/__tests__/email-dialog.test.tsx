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

it('has the follow-up’s own spacing: 10px round the card, 24px under the reason', () => {
  render(
    <EmailDialog title="Follow up email" reason="Overqualified" followUp onClose={() => {}}>
      <p>Mail</p>
    </EmailDialog>,
  )
  const card = screen.getByRole('dialog').children[1]!
  expect([...card.classList]).toEqual(expect.arrayContaining(['p-[10px]', 'gap-[24px]']))
  expect(card.children[0]).toHaveTextContent('Reason: Overqualified')
  expect(card.children[0]!.className).toBe('')
})

it('stays the same height as text is added, which scrolls inside', () => {
  const box = () =>
    screen.getByRole('textbox', { name: 'Message' }).closest<HTMLElement>('.overflow-y-auto')!
  const { unmount } = render(<Dialog />)
  expect(box()).toHaveClass(
    'h-[calc(208px+min(var(--signature,0px),80px)-var(--banner,0px))]',
    'overflow-y-auto',
  )
  const empty = box().className
  unmount()
  render(<Dialog body="s" />)
  expect(box().className).toBe(empty)
})

it('puts the warning beside the tools, so the message keeps its room', () => {
  render(<Dialog body="Hi {{booking_link}}" />)
  const row = screen.getByRole('button', { name: 'Variables' }).parentElement!.parentElement!
  expect(row).toContainElement(screen.getByRole('alert'))
})

it('gives the warning its room out of the message when it wraps over the tools', () => {
  const height = vi
    .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
    .mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('flex-wrap') ? 72 : 32
    })
  render(<Dialog body="Hi {{booking_link}}" />)
  const area = screen
    .getByRole('textbox', { name: 'Message' })
    .closest<HTMLElement>('.group\\/message')!
  expect(area.style.getPropertyValue('--banner')).toBe('40px')
  height.mockRestore()
})

it('shows there is more of a long message until it is scrolled to the end', () => {
  const inner = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(300)
  const outer = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(176)
  render(<Dialog body="A long one" />)
  const box = screen
    .getByRole('textbox', { name: 'Message' })
    .closest<HTMLElement>('.overflow-y-auto')!
  const area = box.closest('.group\\/message')
  expect(area).toHaveAttribute('data-more')
  // Past the box's edge, or a line of the text shows under the fade.
  expect(box.nextElementSibling).toHaveClass('-inset-px')
  box.scrollTop = 124
  fireEvent.scroll(box)
  expect(area).not.toHaveAttribute('data-more')
  inner.mockRestore()
  outer.mockRestore()
})
