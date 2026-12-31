// The candidate panel on a phone (Not in Figma, which draws desktop only). jsdom
// lays nothing out, so these check the classes that do it.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApplicationsView } from '@/components/applications/applications-view'
import { ConnectMailboxDialog } from '@/components/applications/connect-mailbox-dialog'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/job1',
  useSearchParams: () => new URLSearchParams(),
}))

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
const APP = {
  id: 'a1',
  name: 'Sofia Martinez',
  email: 'a1@example.com',
  status: 'in_review',
  stage_id: 'applied',
  submitted_at: '2026-12-01T10:00:00Z',
}
const EMAIL = {
  id: 'm1',
  subject: 'Next steps',
  body: 'Hello Sofia',
  status: 'sent',
  sent_at: '2026-12-02T09:00:00Z',
  created_at: '2026-12-02T09:00:00Z',
}

function reply({ url, method }: FakeRequest): unknown {
  if (url === '/hiring/me') return { user_id: 'u1', permissions: [] }
  if (url === `/jobs/${JOB}`) return { id: JOB, title: 'Designer', created_by: 'u1' }
  if (url === `/jobs/${JOB}/stages`) return STAGES
  if (url === '/hiring/disqualification-reasons') return [{ code: 'other', label: 'Other' }]
  if (url === APPS) return { items: [APP], counts: {}, stage_counts: {} }
  if (url === `${APPS}/a1`) return { ...APP, can_decide: true, tags: [] }
  if (url === `${APPS}/a1/emails`) return [EMAIL]
  if (url.endsWith('/activity')) return { items: [] }
  if (method === 'post') return {}
  return []
}

const classes = (element: Element | null | undefined) => (element?.className ?? '').split(/\s+/)

async function openPanel(): Promise<HTMLElement> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ApplicationsView jobId={JOB} />
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Sofia Martinez' }))
  const panel = await screen.findByRole('dialog', { name: 'Sofia Martinez' })
  await waitFor(() => expect(disqualify(panel)).toBeEnabled())
  return panel
}

const disqualify = (panel: HTMLElement) =>
  within(panel)
    .getAllByRole('button', { name: 'Disqualify' })
    .find((button) => button.getAttribute('aria-haspopup') === 'dialog')!

/** The row Disqualify and Move to share, and the whole action bar. */
const decisions = (panel: HTMLElement) =>
  within(panel).getByRole('button', { name: 'Move to' }).parentElement!
const bar = (panel: HTMLElement) => decisions(panel).parentElement!.parentElement!

beforeEach(() => {
  window.localStorage.clear()
  fakeFetch(async (request) => {
    if (/signatures|mailbox|parsed-resume|booking-links/.test(request.url))
      return json({ error: { code: 'NOT_FOUND' } }, 404)
    return json({ data: reply(request) })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('the action bar on a phone', () => {
  it('wraps, with Disqualify and Move to on a row of their own', async () => {
    const panel = await openPanel()
    // One 44px row on desktop, as Figma draws it.
    expect(classes(bar(panel))).toEqual(
      expect.arrayContaining(['h-[44px]', 'max-[640px]:h-auto', 'max-[640px]:flex-wrap']),
    )
    expect(classes(decisions(panel))).toEqual(
      expect.arrayContaining(['max-[640px]:w-full', 'max-[640px]:*:flex-1']),
    )
    expect(decisions(panel)).toContainElement(disqualify(panel))
  })

  it('never scrolls or clips, which hid what Disqualify opens', async () => {
    const panel = await openPanel()
    fireEvent.click(disqualify(panel))
    const list = await screen.findByRole('listbox', { name: 'Reason for disqualifying' })
    for (let box = list.parentElement; box && box !== panel; box = box.parentElement) {
      // The list's own frame rounds its corners; everything it hangs from is open.
      if (box.contains(disqualify(panel)))
        expect(box.className).not.toMatch(/overflow-(x-|y-)?(auto|scroll|hidden|clip)/)
    }
  })

  it('opens the reasons under Disqualify, and the form across the row', async () => {
    const panel = await openPanel()
    fireEvent.click(disqualify(panel))
    const list = await screen.findByRole('listbox', { name: 'Reason for disqualifying' })
    // They hang from the row, not from the button.
    expect(classes(disqualify(panel).parentElement)).toContain('max-[640px]:static')
    expect(classes(decisions(panel))).toContain('max-[640px]:relative')
    expect(classes(list.closest('.top-full'))).toEqual(
      expect.arrayContaining(['right-0', 'max-[640px]:right-auto', 'max-[640px]:left-[10px]']),
    )
    fireEvent.click(within(list).getByText('Accepted another offer'))
    const form = (await within(panel).findByRole('button', { name: 'Change' })).closest('.top-full')
    expect(classes(form)).toEqual(
      expect.arrayContaining([
        'w-[330px]',
        'max-[640px]:w-auto',
        'max-[640px]:left-[10px]',
        'max-[640px]:right-[10px]',
        // A short phone scrolls it, so its last button stays in reach.
        'max-[640px]:[@media(max-height:620px)]:overflow-y-auto',
      ]),
    )
  })

  it('gives the stage chip’s place to the name once that has scrolled away', async () => {
    const observers: Array<{ callback: IntersectionObserverCallback; targets: Element[] }> = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        targets: Element[] = []
        constructor(public callback: IntersectionObserverCallback) {
          observers.push(this)
        }
        observe(target: Element): void {
          this.targets.push(target)
        }
        unobserve(): void {}
        disconnect(): void {}
      },
    )
    const panel = await openPanel()
    const chip = () => within(bar(panel)).getByText('Applied').closest('div')
    expect(classes(chip())).not.toContain('max-[640px]:hidden')
    const watcher = observers.find((item) => item.targets.some((t) => t.tagName === 'H2'))!
    act(() =>
      watcher.callback(
        [
          {
            isIntersecting: false,
            boundingClientRect: { top: 40 } as DOMRectReadOnly,
            rootBounds: { top: 100 } as DOMRectReadOnly,
          } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      ),
    )
    expect(within(panel).getByTestId('panel-bar-name')).toHaveTextContent('Sofia Martinez')
    expect(classes(chip())).toContain('max-[640px]:hidden')
    // The line above still says it.
    expect(within(panel).getByText('1 of 1 in')).toBeInTheDocument()
  })
})

describe('the tabs on a phone', () => {
  it('put the open email under the list, as the Overview puts its details under the answers', async () => {
    const panel = await openPanel()
    fireEvent.click(within(panel).getByRole('tab', { name: /Communications/ }))
    const threads = await within(panel).findByRole('list', { name: 'Email threads' })
    const list = threads.parentElement!.parentElement!
    const row = list.parentElement!
    expect(classes(row)).toEqual(expect.arrayContaining(['flex', '@max-[640px]:flex-col']))
    // Figma's 202px beside the email on desktop.
    expect(classes(list)).toEqual(expect.arrayContaining(['w-[202px]', '@max-[640px]:w-full']))
    // The upright line between them gives way to a flat one.
    const [, upright, flat] = [...row.children]
    expect(classes(upright)).toContain('@max-[640px]:hidden')
    expect(classes(flat)).toEqual(expect.arrayContaining(['hidden', '@max-[640px]:flex']))
    expect(row.closest('[class~="@container"]')).not.toBeNull()
  })
})

describe('connecting a mailbox on a phone', () => {
  it('shares the row between the Connect buttons, with Cancel under them', () => {
    render(<ConnectMailboxDialog connecting={null} onConnect={vi.fn()} onClose={vi.fn()} />)
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    expect(classes(cancel.parentElement)).toContain('max-[560px]:flex-wrap')
    expect(classes(cancel)).toEqual(
      expect.arrayContaining(['max-[560px]:order-last', 'max-[560px]:w-full']),
    )
    for (const name of ['Connect Google', 'Connect Microsoft'])
      expect(classes(screen.getByRole('button', { name }))).toContain('max-[560px]:flex-1')
  })
})
