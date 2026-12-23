import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import PublishRoute from '@/app/dashboard/jobs/new/publish/page'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

const JOB = '11111111-1111-4111-8111-111111111111'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/new/publish',
  useSearchParams: () => new URLSearchParams(`job=${JOB}`),
}))

let checks = 0

beforeEach(() => {
  checks = 0
  fakeFetch(async ({ url }) => {
    if (url.includes('publish-check')) {
      checks += 1
      // The first check fails; the second never comes back, so it is still running.
      return checks === 1
        ? json({ error: { code: 'INTERNAL', message: 'no' } }, 500)
        : new Promise<Response>(() => {})
    }
    if (url.endsWith(`/jobs/${JOB}`)) {
      return json({ data: { id: JOB, title: 'Designer', status: 'draft', revision: 1 } })
    }
    return json({ data: [] })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('shows the spinner, not the failure, while the compliance check runs again', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <PublishRoute />
    </QueryClientProvider>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  const running = await screen.findByText('Checking this job…')
  expect(running.closest('[role="status"]')?.querySelector('[data-spinner]')).toBeTruthy()
  expect(screen.queryByText('Compliance check failed')).toBeNull()
  expect(checks).toBe(2)
})
