// With no jobs yet, the page offers only what works. "Create with AI" has
// nothing behind it, so it shows on staging alone.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import JobsPage from '@/app/dashboard/jobs/page'
import { requests } from '@/lib/requests'

import type * as NavConfig from '@/components/dashboard/nav-config'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/dashboard/jobs',
}))

const staging = vi.hoisted(() => ({ on: false }))
vi.mock('@/components/dashboard/nav-config', async (original) => ({
  ...(await original<typeof NavConfig>()),
  get SHOW_UNBUILT_NAV() {
    return staging.on
  },
}))

afterEach(cleanup)

async function showFirstJobPage(onStaging: boolean) {
  staging.on = onStaging
  vi.spyOn(requests, 'getJobs').mockResolvedValue([])
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <JobsPage />
    </QueryClientProvider>,
  )
  await screen.findByText('Create your first job')
}

it('leaves out Create with AI in production', async () => {
  await showFirstJobPage(false)
  expect(screen.queryByRole('button', { name: 'Create with AI' })).toBeNull()
})

it('keeps it on staging, where unbuilt parts show', async () => {
  await showFirstJobPage(true)
  expect(screen.getByRole('button', { name: 'Create with AI' })).toBeTruthy()
})
