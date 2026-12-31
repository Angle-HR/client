import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CareersBoard } from '@/components/careers/careers-board'
import { PlainApplyPage } from '@/components/careers/plain-apply-page'
import { PlainJobPage } from '@/components/careers/plain-job-page'
import { PublicJobPage } from '@/components/careers/public-job-page'
import { PublicOfferPage } from '@/components/offers/public-offer-page'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

import type { ReactElement } from 'react'

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))

const JOB = {
  state: 'open',
  accepting: true,
  consent_required: false,
  markets: ['GB'],
  job: {
    title: 'Synthetic role',
    company: 'Test Co',
    questions: [{ id: 'q1', key: 'name', type: 'short_text', label: 'Full name' }],
  },
}
const OFFER = { title: 'Synthetic offer', body: 'Dear Test', status: 'sent', can_respond: true }

const COMPANY = {
  name: 'Synthetic Co',
  jobs: [{ public_id: 'p1', title: 'Synthetic role', team: 'Design' }],
}

let answer: () => Response | Promise<Response>
let client: QueryClient

const show = (page: ReactElement) =>
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>)
const down = () => json({ error: { code: 'INTERNAL', message: 'x' } }, 500)
const gone = () => json({ error: { code: 'NOT_FOUND', message: 'x' } }, 404)
const never = () => new Promise<Response>(() => {})
/** The queries tell the page a moment after they finish. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)))
const refresh = async () => {
  await act(() => client.refetchQueries())
  await settle()
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  fakeFetch(() => answer())
})
afterEach(() => {
  cleanup()
  onlineManager.setOnline(true)
  focusManager.setFocused(undefined)
})

const PAGES = [
  { page: 'job (designed)', element: <PublicJobPage slug="test" jobId="p1" />, data: JOB },
  { page: 'job (plain)', element: <PlainJobPage publicId="p1" />, data: JOB },
  { page: 'apply', element: <PlainApplyPage publicId="p1" />, data: JOB },
  { page: 'offer', element: <PublicOfferPage token="t1" />, data: OFFER },
  { page: 'careers', element: <CareersBoard slug="test" />, data: COMPANY },
]

describe.each(PAGES)('the $page page', ({ page, element, data }) => {
  it('says that it is loading', async () => {
    answer = never
    show(element)
    expect(screen.getByRole('status').textContent).toMatch(/^Loading/)
  })

  it('a failed request can be tried again, and is not called missing', async () => {
    answer = down
    show(element)
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t load/)
    expect(screen.queryByText(/isn’t available|not available/)).toBeNull()
    answer = () => json({ data })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: /Synthetic/ })).toBeTruthy()
  })

  it('the button stays and shows it is busy while trying again, then focus goes to the page', async () => {
    answer = down
    show(element)
    const button = await screen.findByRole('button', { name: 'Try again' })
    let arrive: (response: Response) => void = () => {}
    answer = () => new Promise((resolve) => (arrive = resolve))
    button.focus()
    fireEvent.click(button)
    await settle()
    expect(screen.getByRole('button', { name: 'Try again' })).toBe(button)
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(document.activeElement).toBe(button)
    await act(async () => arrive(json({ data })))
    const heading = await screen.findByRole('heading', { name: /Synthetic/ })
    expect(document.activeElement).not.toBe(document.body)
    expect(document.activeElement!.contains(heading)).toBe(true)
  })

  it('focus goes to the message when trying again finds nothing', async () => {
    answer = down
    show(element)
    answer = gone
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await screen.findByText(/available/)
    expect(document.activeElement).toBe(screen.getByRole('alert'))
  })

  it('loads by itself when the connection comes back after a failure', async () => {
    answer = down
    show(element)
    await screen.findByRole('alert')
    answer = () => json({ data })
    act(() => {
      onlineManager.setOnline(false)
      onlineManager.setOnline(true)
    })
    expect(await screen.findByRole('heading', { name: /Synthetic/ })).toBeTruthy()
  })

  // The careers page has no form to lose, so its list is read again (in the app, once it is a minute old).
  it.skipIf(page === 'careers')('opened again, it shows what it had without asking', async () => {
    answer = () => json({ data })
    show(element)
    await screen.findByRole('heading', { name: /Synthetic/ })
    cleanup()
    const reload = vi.fn(gone)
    answer = reload
    show(element)
    await settle()
    expect(reload).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: /Synthetic/ })).toBeTruthy()
  })

  it('without a connection it says so instead of loading for ever', async () => {
    onlineManager.setOnline(false)
    answer = () => json({ data })
    show(element)
    expect(screen.getByRole('alert').textContent).toMatch(/couldn’t load/)
    act(() => onlineManager.setOnline(true))
    expect(await screen.findByRole('heading', { name: /Synthetic/ })).toBeTruthy()
  })

  it.each([404, 410])('a %i is a missing page, with nothing to try again', async (status) => {
    answer = () => json({ error: { code: 'NOT_FOUND', message: 'x' } }, status)
    show(element)
    expect((await screen.findByRole('alert')).textContent).toMatch(/available/)
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('keeps showing what it has when a later refresh fails', async () => {
    answer = () => json({ data })
    show(element)
    await screen.findByRole('heading', { name: /Synthetic/ })
    answer = down
    await refresh()
    expect(screen.getByRole('heading', { name: /Synthetic/ })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('work in progress', () => {
  it('a half-filled application survives a refresh that fails', async () => {
    answer = () => json({ data: JOB })
    show(<PlainApplyPage publicId="p1" />)
    fireEvent.change(await screen.findByLabelText(/Full name/), { target: { value: 'Test' } })
    answer = down
    await refresh()
    expect(screen.getByLabelText<HTMLInputElement>(/Full name/).value).toBe('Test')
  })

  it.each([
    ['closed', () => json({ data: { ...JOB, state: 'closed', accepting: false } })],
    ['taken down', gone],
  ])('coming back to the tab after the job was %s takes nothing away', async (_, now) => {
    for (const element of [PAGES[0]!.element, PAGES[2]!.element]) {
      client.clear()
      answer = () => json({ data: JOB })
      show(element)
      fireEvent.change(await screen.findByLabelText(/Full name/), { target: { value: 'Test' } })
      answer = now
      act(() => {
        focusManager.setFocused(false)
        focusManager.setFocused(true)
        onlineManager.setOnline(false)
        onlineManager.setOnline(true)
      })
      await settle()
      expect(screen.getByLabelText<HTMLInputElement>(/Full name/).value).toBe('Test')
      cleanup()
    }
  })

  it('a declined offer stays declined when the connection comes back', async () => {
    answer = () => json({ data: OFFER })
    client.setDefaultOptions({ queries: { retry: false, staleTime: 0 } })
    show(<PublicOfferPage token="t1" />)
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }))
    fireEvent.click(await screen.findByText('Decline to Sign'))
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }))
    await screen.findByText('You declined this offer.')
    // The server ends the link when an offer is declined.
    const reload = vi.fn(gone)
    answer = reload
    act(() => onlineManager.setOnline(false))
    act(() => onlineManager.setOnline(true))
    await settle()
    expect(reload).not.toHaveBeenCalled()
    expect(screen.getByText('You declined this offer.')).toBeTruthy()
  })
})

describe('a job that takes no applications', () => {
  it.each([
    ['closed', { state: 'closed', accepting: false }],
    ['paused', { state: 'paused', accepting: false }],
    ['open but not accepting', { accepting: false }],
  ])('%s: no page offers a form', async (_, change) => {
    answer = () => json({ data: { ...JOB, ...change } })
    for (const element of PAGES.slice(0, 3).map(({ element }) => element)) {
      client.clear()
      show(element)
      await screen.findAllByText('This job is not taking applications.')
      expect(screen.queryByRole('button', { name: /apply/i })).toBeNull()
      expect(screen.queryByRole('link', { name: /apply/i })).toBeNull()
      expect(document.querySelector('form')).toBeNull()
      cleanup()
    }
  })

  it.each(['consent_required', 'accepting', 'state'])(
    'an answer without %s is not guessed at: no application can be sent',
    async (field) => {
      answer = () => json({ data: { ...JOB, [field]: undefined } })
      show(<PlainApplyPage publicId="p1" />)
      expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t load/)
      expect(document.querySelector('form')).toBeNull()
    },
  )
})

it('a careers page nobody has says so', async () => {
  answer = gone
  show(<CareersBoard slug="nobody" />)
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/isn’t available/))
})

it('the careers page, opened again, shows what it had while it reads the jobs again', async () => {
  answer = () => json({ data: COMPANY })
  show(<CareersBoard slug="test" />)
  await screen.findByRole('link', { name: /Synthetic role/ })
  cleanup()
  answer = () => json({ data: { ...COMPANY, jobs: [{ public_id: 'p2', title: 'Newer role' }] } })
  show(<CareersBoard slug="test" />)
  expect(screen.getByRole('link', { name: /Synthetic role/ })).toBeTruthy()
  expect(await screen.findByRole('link', { name: /Newer role/ })).toBeTruthy()
})
