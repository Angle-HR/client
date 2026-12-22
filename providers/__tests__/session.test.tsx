// One owner for the end of a session: what each way of ending it leaves behind,
// and that signing in again works the first time.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import DashboardLayout from '@/app/dashboard/layout'
import LoginPage from '@/app/login/page'
import { apiClient } from '@/config/api-client'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'
import { getCsrfToken } from '@/lib/csrf'
import { queryKeys } from '@/lib/query-keys'
import { sessionExpired, sessionLeft, signedOut, takeReturnPath } from '@/lib/session'
import { SessionWatcher } from '@/providers/session'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

const nav = vi.hoisted(() => ({ path: '/dashboard/jobs', replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: nav.replace, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams(),
}))

const ME = { id: 'u1', email: 'sam@example.com', csrf_token: 'tok' }
let answer: (request: FakeRequest) => Response | Promise<Response>
let calls: FakeRequest[]
let client: QueryClient

const gone = () => json({ error: { code: 'UNAUTHORIZED', message: 'sign in' } }, 401)
const signedIn = ({ url }: FakeRequest) => json({ data: url === '/auth/me' ? ME : {} })

function App() {
  return (
    <QueryClientProvider client={client}>
      <SessionWatcher />
      {nav.path === '/login' ? (
        <LoginPage />
      ) : (
        <DashboardLayout>
          <p>The page</p>
        </DashboardLayout>
      )}
    </QueryClientProvider>
  )
}

/** Opens a page, as the router would. */
function show(path: string, rerender?: (ui: React.ReactNode) => void) {
  nav.path = path.split('?')[0]!
  window.history.replaceState(null, '', path)
  if (rerender) {
    rerender(<App />)
    return { rerender }
  }
  return render(<App />)
}

async function signOut() {
  fireEvent.click(await screen.findByRole('button', { name: /sam@example.com/ }))
  fireEvent.click(await screen.findByRole('option', { name: 'Sign out' }))
}

beforeEach(() => {
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
  nav.replace.mockReset()
  // The session module outlives each test, as it does each page.
  signedOut()
  sessionLeft()
  localStorage.clear()
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
  answer = signedIn
  calls = fakeFetch((request) => answer(request))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('a session that expires', () => {
  it('goes to sign-in from any read, once, and says why', async () => {
    const { rerender } = show('/dashboard/jobs/j1?tab=2')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))

    answer = gone
    // Not the account request: any read of the page that is open. Two at once, as pages do.
    await act(() =>
      Promise.allSettled([apiClient.get('/jobs/j1'), apiClient.get('/hiring/people')]),
    )
    expect(nav.replace.mock.calls).toEqual([['/login']])
    expect(getCsrfToken()).toBeNull()
    // The page asks for more while it is leaving, and again once it has left.
    await act(() => Promise.allSettled([apiClient.get('/jobs/j1/stages')]))
    window.history.replaceState(null, '', '/login')
    await act(() => Promise.allSettled([apiClient.get('/jobs/j1/tags')]))

    show('/login', rerender)
    expect(screen.getByText('Your session ended. Sign in again.')).toBeInTheDocument()
    expect(client.getQueryCache().getAll()).toEqual([])
    expect(takeReturnPath()).toBe('/dashboard/jobs/j1?tab=2')
    expect(takeReturnPath()).toBe('/dashboard')
  })

  it('lets the next sign-in straight into the dashboard', async () => {
    const { rerender } = show('/dashboard')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    answer = gone
    await act(() => client.refetchQueries({ queryKey: queryKeys.me }))
    show('/login', rerender)
    nav.replace.mockReset()

    answer = signedIn
    show('/dashboard', rerender)
    expect(await screen.findByText('The page')).toBeInTheDocument()
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    expect(nav.replace).not.toHaveBeenCalled()
  })

  /** A change that reloads its lists whether it worked or not, as the optimistic ones do. */
  async function failedSave() {
    answer = gone
    await act(async () => {
      await Promise.allSettled([apiClient.patch('/jobs/j1', { title: 'Chef' })])
      await Promise.allSettled([apiClient.get('/jobs/j1/stages'), apiClient.get('/jobs')])
    })
  }

  it('keeps the page when a save finds out, reloads after it included, and says so', async () => {
    show('/dashboard/jobs/new')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    await failedSave()
    expect(nav.replace).not.toHaveBeenCalled()
    expect(screen.getByText('The page')).toBeInTheDocument()
    expect(screen.getByText('Your session ended')).toBeInTheDocument()

    // Looking at the tab again without having signed in changes nothing.
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    expect(nav.replace).not.toHaveBeenCalled()
    expect(screen.getByText('The page')).toBeInTheDocument()

    // Signed in again in another tab, then back here: ready to save.
    answer = signedIn
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    await waitFor(() => expect(screen.queryByText('Your session ended')).toBeNull())
    expect(screen.getByText('The page')).toBeInTheDocument()
  })

  it('goes to sign-in from the next page after a failed save', async () => {
    const { rerender } = show('/dashboard/jobs/new')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    await failedSave()
    show('/dashboard/jobs', rerender)
    await act(() => Promise.allSettled([apiClient.get('/jobs')]))
    expect(nav.replace).toHaveBeenCalledWith('/login')
  })

  it('forgets a held page’s data once the person goes to sign-in themselves', async () => {
    const { rerender } = show('/dashboard/jobs/new')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    await failedSave()
    show('/login', rerender)
    await waitFor(() => expect(client.getQueryCache().getAll()).toEqual([]))
  })

  it('ignores a late answer from the hold after signing in elsewhere', async () => {
    show('/dashboard/jobs/new')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    await failedSave()
    let late: (response: Response) => void = () => undefined
    answer = ({ url }) =>
      url === '/slow' ? new Promise<Response>((resolve) => (late = resolve)) : json({ data: ME })
    const slow = apiClient.get('/slow')
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    late(gone())
    await act(() => Promise.allSettled([slow]))
    expect(nav.replace).not.toHaveBeenCalled()
  })

  it('does not hold onboarding, which has no banner: its next read goes to sign-in', async () => {
    show('/onboarding/workspace')
    answer = gone
    await act(() => Promise.allSettled([apiClient.post('/organization/address', {})]))
    expect(nav.replace).not.toHaveBeenCalled()
    await act(() => Promise.allSettled([apiClient.get('/auth/me')]))
    expect(nav.replace).toHaveBeenCalledWith('/login')
  })

  it('keeps the page when a save’s token refresh finds out', async () => {
    show('/dashboard/jobs/new')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    answer = ({ method }) =>
      method === 'patch' ? json({ error: { code: 'CSRF_INVALID', message: 'x' } }, 403) : gone()
    await act(() => Promise.allSettled([apiClient.patch('/jobs/j1', {})]))
    expect(nav.replace).not.toHaveBeenCalled()
  })

  it('ignores a late answer to a request from before the new sign-in', async () => {
    const { rerender } = show('/dashboard')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    let late: (response: Response) => void = () => undefined
    answer = ({ url }) =>
      url === '/slow' ? new Promise<Response>((resolve) => (late = resolve)) : gone()
    const slow = apiClient.get('/slow')
    await act(() => Promise.allSettled([apiClient.get('/jobs')]))
    show('/login', rerender)

    answer = signedIn
    show('/dashboard', rerender)
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    nav.replace.mockReset()
    late(gone())
    await act(() => Promise.allSettled([slow]))
    expect(nav.replace).not.toHaveBeenCalled()
    expect(getCsrfToken()).toBe('tok')
  })

  it('ignores one sent while the page was leaving, too', async () => {
    const { rerender } = show('/dashboard')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    answer = gone
    await act(() => Promise.allSettled([apiClient.get('/jobs')]))
    let late: (response: Response) => void = () => undefined
    answer = () => new Promise<Response>((resolve) => (late = resolve))
    const slow = apiClient.get('/slow')
    show('/login', rerender)

    answer = signedIn
    show('/dashboard', rerender)
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    nav.replace.mockReset()
    late(gone())
    await act(() => Promise.allSettled([slow]))
    expect(nav.replace).not.toHaveBeenCalled()
  })

  it('says nothing about a session to someone who had none here, but still comes back', async () => {
    answer = gone
    show('/dashboard/jobs')
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/login'))
    expect(sessionExpired()).toBe(false)
    expect(takeReturnPath()).toBe('/dashboard/jobs')
  })

  it('leaves the public pages alone', async () => {
    show('/login')
    answer = gone
    await act(() => Promise.allSettled([apiClient.get('/public/offers/x')]))
    expect(nav.replace).not.toHaveBeenCalled()
  })
})

describe('signing out', () => {
  it('leaves nothing of the session behind', async () => {
    localStorage.setItem('openhr:job-preview:j1', '{"draft":{"payMin":"50000"}}')
    localStorage.setItem('openhr.theme', 'dark')
    const { rerender } = show('/dashboard/jobs')
    await signOut()
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/login'))
    // The page asks for something on its way out; that is no session to come back to.
    answer = gone
    await act(() => Promise.allSettled([apiClient.get('/jobs')]))
    show('/login', rerender)

    expect(client.getQueryCache().getAll()).toEqual([])
    expect(getCsrfToken()).toBeNull()
    expect(Object.keys(localStorage)).toEqual(['openhr.theme'])
    expect(screen.queryByText(/Your session ended/)).toBeNull()
    expect(takeReturnPath()).toBe('/dashboard')
  })

  it('says so when it fails, stays signed in, and can be tried again', async () => {
    show('/dashboard/jobs')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    answer = (request) =>
      request.url === '/auth/logout' ? json({ error: {} }, 503) : signedIn(request)
    await signOut()
    expect(await screen.findByText('You’re still signed in')).toBeInTheDocument()
    expect(nav.replace).not.toHaveBeenCalled()
    expect(getCsrfToken()).toBe('tok')

    answer = signedIn
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/login'))
    expect(calls.filter((call) => call.url === '/auth/logout')).toHaveLength(2)
  })

  it('counts as done when the session was already gone', async () => {
    show('/dashboard/jobs')
    await waitFor(() => expect(getCsrfToken()).toBe('tok'))
    answer = (request) => (request.url === '/auth/logout' ? gone() : signedIn(request))
    await signOut()
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/login'))
    expect(screen.queryByText('You’re still signed in')).toBeNull()
  })
})
