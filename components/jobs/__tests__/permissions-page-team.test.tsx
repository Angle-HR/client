import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import PermissionsRoute from '@/app/dashboard/jobs/new/permissions/page'
import { requests } from '@/lib/requests'

const JOB = '0795cc2f-1091-4e27-8e7a-f3be05aec899'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/new/permissions',
  useSearchParams: () => new URLSearchParams(`job=${JOB}`),
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('the team in the Permissions header', () => {
  it('shows who has access, and adds a person as soon as they are invited', async () => {
    let rows = [{ user_id: 'u-bob', name: 'Bob Okafor', email: 'bob@example.test', role: 'viewer' }]
    vi.spyOn(requests, 'getJob').mockResolvedValue({ id: JOB, revision: 1, created_by: 'u-me' })
    vi.spyOn(requests, 'listPeople').mockResolvedValue([
      { id: 'u-me', name: 'Jerry Demo', email: 'me@example.test', colour: 'orange' },
      { id: 'u-bob', name: 'Bob Okafor', email: 'bob@example.test', colour: 'yellow' },
      { id: 'u-alice', name: 'Alice Morgan', email: 'alice@example.test', colour: 'blue' },
    ])
    vi.spyOn(requests, 'getJobMembers').mockImplementation(async () => rows)
    vi.spyOn(requests, 'setJobMembers').mockImplementation(async () => {
      rows = [
        ...rows,
        { user_id: 'u-alice', name: 'Alice Morgan', email: 'alice@example.test', role: 'viewer' },
      ]
    })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <PermissionsRoute />
      </QueryClientProvider>,
    )
    await screen.findByRole('img', { name: /^Team: Jerry Demo, Can manage; Bob Okafor, [^;]+$/ })

    fireEvent.click(screen.getByRole('button', { name: /Alice Morgan/ }))
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: /invite/i }))
    await waitFor(() =>
      expect(screen.getByRole('img', { name: /^Team: .*; Alice Morgan, / })).toBeTruthy(),
    )
  })
})
