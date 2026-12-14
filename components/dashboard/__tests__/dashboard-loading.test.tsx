// While the account and the jobs load, the dashboard keeps its frame with
// placeholders, and the page's own requests go out alongside the account's.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import JobsPage from '@/app/dashboard/jobs/page'
import DashboardLayout from '@/app/dashboard/layout'
import DashboardPage from '@/app/dashboard/page'
import { TemplatesPanel } from '@/components/jobs/templates/templates-panel'
import { axiosInstance } from '@/config/axios'

import type { ReactNode } from 'react'

const replace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs',
  useSearchParams: () => new URLSearchParams(),
}))

const ME = {
  id: 'u1',
  email: 'sam@example.com',
  first_name: 'Sam',
  onboarding: { status: 'completed' },
}
const ROUTES: Record<string, unknown> = {
  '/auth/me': ME,
  '/hiring/me': { user_id: 'u1', company_name: 'Acme', permissions: ['job.manage_any'] },
  '/jobs': [],
  '/jobs/counts': {},
  '/organization/verification': { status: 'verified' },
}

type Call = InternalAxiosRequestConfig
const realAdapter = axiosInstance.defaults.adapter
let calls: Call[] = []
/** Reads of these paths wait for `release()`. */
let hold = new Set<string>()
let waiting: Array<() => void> = []
let unauthorized = false

function release(): Promise<void> {
  return act(async () => {
    for (const go of waiting.splice(0)) go()
  })
}

beforeEach(() => {
  // jsdom has no matchMedia: a wide screen, which never changes.
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
  calls = []
  hold = new Set()
  waiting = []
  unauthorized = false
  replace.mockReset()
  axiosInstance.defaults.adapter = (async (config) => {
    calls.push(config)
    const url = config.url ?? ''
    if (hold.has(url)) await new Promise<void>((go) => waiting.push(go))
    if (unauthorized && url === '/auth/me') {
      const response = {
        data: { error: { message: 'Signed out' } },
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { ...config, headers: new AxiosHeaders() },
      }
      throw new AxiosError('Signed out', 'ERR_BAD_REQUEST', config, null, response)
    }
    const data = url in ROUTES ? ROUTES[url] : []
    return { data: { data }, status: 200, statusText: 'OK', headers: {}, config }
  }) as AxiosAdapter
})
afterEach(() => {
  cleanup()
  axiosInstance.defaults.adapter = realAdapter
})

function renderInShell(page: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <DashboardLayout>{page}</DashboardLayout>
    </QueryClientProvider>,
  )
}

describe('the dashboard while the account loads', () => {
  it('draws the frame and the page, not the setting-up screen', async () => {
    hold.add('/auth/me')
    renderInShell(<p>The page</p>)
    expect(await screen.findByText('The page')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument()
    expect(screen.queryByText(/setting up your account/i)).toBeNull()
    // The workspace name and the verification button wait for the account.
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.queryByText('Verification in progress')).toBeNull()

    await release()
    expect(await screen.findByText('Acme')).toBeInTheDocument()
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it('asks for the jobs at the same time as the account', async () => {
    hold.add('/auth/me')
    renderInShell(<JobsPage />)
    await waitFor(() => expect(calls.some((call) => call.url === '/jobs')).toBe(true))
    expect(waiting).toHaveLength(1)
    await release()
  })

  it('leaves the page empty when signed out, while it goes to sign-in', async () => {
    unauthorized = true
    renderInShell(<p>The page</p>)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'))
    expect(screen.queryByText('The page')).toBeNull()
  })

  it('home: holds the welcome sentence until it knows the verification', async () => {
    hold.add('/auth/me')
    renderInShell(<DashboardPage />)
    expect(await screen.findByText('Welcome to Open HR')).toBeInTheDocument()
    expect(screen.queryByText(/reviewing your account/)).toBeNull()
    expect(screen.queryByText(/workspace is ready/)).toBeNull()
    await release()
    expect(await screen.findByText(/workspace is ready/)).toBeInTheDocument()
  })
})

describe('the jobs page while the jobs load', () => {
  it('keeps its header, tabs and search, with placeholder rows, and no wrong counts', async () => {
    hold.add('/jobs')
    hold.add('/jobs/counts')
    renderInShell(<JobsPage />)
    expect(await screen.findByRole('status', { name: 'Loading jobs' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Jobs' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Search jobs' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'All Job Listing' })).toHaveTextContent(
      /^All Job Listing$/,
    )
    // An empty list isn't known yet, so no first-job invitation.
    expect(screen.queryByText('Create your first job')).toBeNull()

    await release()
    expect(await screen.findByText('Create your first job')).toBeInTheDocument()
  })
})

describe('the templates tab while the templates load', () => {
  it('shows placeholder rows, then the templates', async () => {
    hold.add('/hiring/templates')
    renderInShell(<TemplatesPanel view="list" search="" />)
    expect(await screen.findByRole('status', { name: 'Loading templates' })).toBeInTheDocument()
    await release()
    expect(await screen.findByText('No templates yet')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Loading templates' })).toBeNull()
  })

  it('in the board view, shows its two columns', async () => {
    hold.add('/hiring/templates')
    renderInShell(<TemplatesPanel view="board" search="" />)
    const region = await screen.findByRole('status', { name: 'Loading templates' })
    expect(region.querySelectorAll('.w-\\[334px\\]')).toHaveLength(2)
    await release()
  })
})
