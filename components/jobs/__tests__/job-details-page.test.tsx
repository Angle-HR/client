import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import JobDetailsRoute from '@/app/dashboard/jobs/new/page'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

const JOB = '11111111-1111-4111-8111-111111111111'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/new',
  useSearchParams: () => new URLSearchParams(`job=${JOB}`),
}))

let status = 'draft'

beforeEach(() => {
  status = 'draft'
  fakeFetch(async ({ url }) => {
    if (url.endsWith(`/jobs/${JOB}`)) {
      return json({ data: { id: JOB, title: 'Designer', status, revision: 1 } })
    }
    if (/departments|templates|people|timezones|skills/.test(url)) return json({ data: [] })
    return json({ data: {} })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <JobDetailsRoute />
    </QueryClientProvider>,
  )
}

describe('the job details step, opened to edit', () => {
  it('a draft goes on to the next step: "Save & continue", as when creating', async () => {
    renderPage()
    expect(await screen.findByRole('button', { name: 'Save & continue' })).toBeTruthy()
  })

  it('a job past draft only saves its changes', async () => {
    status = 'open'
    renderPage()
    expect(await screen.findAllByRole('button', { name: 'Save Changes' })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Save & continue' })).toBeNull()
  })
})
