// What the jobs page opens: a draft's form on a click, its Publish step when it
// is dropped on Open, and any other job's candidates.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import JobsPage from '@/app/dashboard/jobs/page'
import { JOB_FIXTURES } from '@/lib/jobs/fixtures'
import { requests } from '@/lib/requests'
import { toShortId } from '@/lib/short-id'

const push = vi.hoisted(() => vi.fn())
const url = vi.hoisted(() => ({ query: '' }))
vi.mock('next/navigation', () => {
  const router = { push, replace: vi.fn() }
  return {
    useRouter: () => router,
    useSearchParams: () => new URLSearchParams(url.query),
    usePathname: () => '/dashboard/jobs',
  }
})

const DRAFT = JOB_FIXTURES.find((job) => job.status === 'draft')!
const OPEN = JOB_FIXTURES.find((job) => job.status === 'open')!

let under: Element | null = null
Object.defineProperty(document, 'elementsFromPoint', {
  configurable: true,
  value: () => (under ? [under] : []),
})

const transition = vi.spyOn(requests, 'transitionJob')
beforeEach(() => {
  push.mockClear()
  transition.mockClear()
  vi.spyOn(requests, 'getJobs').mockResolvedValue([DRAFT, OPEN])
})
afterEach(cleanup)

const slot = (id: string) => document.querySelector<HTMLElement>(`[data-board-card="${id}"]`)!
const column = (status: string) => document.querySelector(`[data-board-column="${status}"]`)

describe.each(['list', 'board'])('in the %s view', (view) => {
  async function show() {
    url.query = `view=${view}`
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <JobsPage />
      </QueryClientProvider>,
    )
    await screen.findAllByText(DRAFT.title)
  }

  it('a click on a draft opens its form, and on an open job its candidates', async () => {
    await show()
    fireEvent.click(slot(DRAFT.id))
    expect(push).toHaveBeenLastCalledWith(`/dashboard/jobs/new?job=${toShortId(DRAFT.id)}`)
    fireEvent.click(slot(OPEN.id))
    expect(push).toHaveBeenLastCalledWith(expect.stringContaining('/applications'))
  })

  it('a draft dropped on Open shows its Publish step and publishes nothing', async () => {
    await show()
    const pointer = { button: 0, pointerId: 1, pointerType: 'mouse' }
    fireEvent.pointerDown(slot(DRAFT.id), { ...pointer, clientX: 100, clientY: 100 })
    under = column('open')
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 160, clientY: 160 })
    fireEvent.pointerUp(window, { pointerId: 1 })
    expect(push).toHaveBeenCalledExactlyOnceWith(
      `/dashboard/jobs/new/publish?job=${toShortId(DRAFT.id)}`,
    )
    expect(transition).not.toHaveBeenCalled()
  })
})
