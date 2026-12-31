import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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
// Holds the job's answer back until a test lets it through.
let jobArrives: Promise<void> = Promise.resolve()
let jobFails = false
let companyAddress = ''
// The answers given at sign-up.
let signup: unknown = {}
// More of the saved job, and the bodies the page saves.
let saved: Record<string, unknown> = {}
let bodies: unknown[] = []

beforeEach(() => {
  status = 'draft'
  jobArrives = Promise.resolve()
  jobFails = false
  companyAddress = ''
  signup = {}
  saved = {}
  bodies = []
  fakeFetch(async ({ url, method, body }) => {
    if (method === 'patch') bodies.push(JSON.parse(String(body)))
    if (url.endsWith(`/jobs/${JOB}`)) {
      await jobArrives
      if (jobFails) return json({ error: { message: 'Down' } }, 500)
      return json({ data: { id: JOB, title: 'Designer', status, revision: 1, ...saved } })
    }
    if (url.endsWith('/hiring/me')) return json({ data: { company_address: companyAddress } })
    if (url.endsWith('/onboarding/status')) return json({ data: signup })
    if (url.endsWith('/countries')) return json({ data: [{ id: 'c-uk', name: 'United Kingdom' }] })
    if (/departments|templates|people|timezones|skills|members/.test(url)) return json({ data: [] })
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
    await screen.findByDisplayValue('Designer')
    expect(screen.getAllByRole('button', { name: 'Save Changes' })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Save & continue' })).toBeNull()
  })
})

describe('the job details step while the draft loads', () => {
  it('shows the loading view, not an empty form anyone could type over, then the draft', async () => {
    let arrive = () => {}
    jobArrives = new Promise((resolve) => (arrive = resolve))
    renderPage()
    expect(await screen.findByRole('status', { name: 'Loading job details' })).toBeTruthy()
    expect(screen.queryByPlaceholderText('e.g. Product designer')).toBeNull()
    // The top bar's save can't save the empty form either.
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()

    await act(async () => arrive())
    expect(await screen.findByDisplayValue('Designer')).toBeTruthy()
    expect(screen.queryByRole('status', { name: 'Loading job details' })).toBeNull()
  })

  it('says so when the draft can’t be loaded, instead of an empty form', async () => {
    jobFails = true
    renderPage()
    expect(await screen.findByText('Something went wrong')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
    expect(screen.queryByPlaceholderText('e.g. Product designer')).toBeNull()
  })
})

describe('"Same as company address"', () => {
  const ADDRESS = '1 High Street, London, UK'
  const country = () => screen.getByRole('textbox', { name: 'Country' })
  const tick = () => screen.getByRole('checkbox', { name: 'Same as company address' })
  const chip = () => screen.queryByRole('button', { name: `Remove ${ADDRESS}` })

  async function openArea() {
    renderPage()
    await screen.findByDisplayValue('Designer')
    fireEvent.click(screen.getByRole('radio', { name: 'Specific area' }))
  }

  it('locks the Country field while ticked, and empties a half-typed search', async () => {
    companyAddress = ADDRESS
    await openArea()
    expect(country()).toBeEnabled()
    fireEvent.change(country(), { target: { value: 'Lon' } })

    fireEvent.click(tick())
    expect(country()).toBeDisabled()
    expect(country()).toHaveValue('')

    fireEvent.click(tick())
    expect(country()).toBeEnabled()
  })

  it('removing the address’s chip unticks the box and unlocks the field', async () => {
    companyAddress = ADDRESS
    await openArea()
    fireEvent.click(tick())
    expect(country()).toBeDisabled()

    fireEvent.click(chip()!)
    expect(tick()).not.toBeChecked()
    expect(country()).toBeEnabled()
  })

  it('a draft saved ticked but with no place gets the address, and saves it as its place', async () => {
    companyAddress = ADDRESS
    saved = { location_mode: 'specific_area', use_company_address: true }
    renderPage()
    await waitFor(() => expect(chip()).toBeTruthy())
    expect(tick()).toBeChecked()

    fireEvent.change(screen.getByDisplayValue('Designer'), { target: { value: 'Engineer' } })
    fireEvent.click(screen.getByRole('button', { name: /save (as draft|changes)/i }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({
      use_company_address: true,
      location_text: ADDRESS,
      markets: [{ market_code: 'UK' }],
    })
  })

  it('uses the address given at sign-up when the hiring API has none', async () => {
    signup = {
      account_type: 'business',
      address: {
        country_id: 'c-uk',
        entry_mode: 'manual',
        line_1: '1 High Street',
        city: 'London',
      },
    }
    await openArea()
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Same as company address' }))
    const place = '1 High Street, London, United Kingdom'
    expect(screen.getByRole('button', { name: `Remove ${place}` })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /save (as draft|changes)/i }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({
      use_company_address: true,
      location_text: place,
      markets: [{ market_code: 'UK' }],
    })
  })

  it('isn’t offered when the company has no address saved, so Country is always there to fill in', async () => {
    saved = { location_mode: 'specific_area', use_company_address: true }
    renderPage()
    await screen.findByDisplayValue('Designer')
    await waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: 'Same as company address' })).toBeNull(),
    )
    expect(country()).toBeEnabled()
  })
})

describe('the pay rules on the job details step', () => {
  it('follow the place chosen', async () => {
    saved = { location_mode: 'specific_area', location_text: 'London, UK' }
    renderPage()
    expect(await screen.findByText('UK pay transparency')).toBeTruthy()
    expect(screen.queryByText('EU Pay Transparency Directive')).toBeNull()
    expect(screen.queryByLabelText('Show on career page (Required in EU)')).toBeNull()
    cleanup()

    saved = { location_mode: 'specific_area', location_text: 'Berlin, Germany' }
    renderPage()
    expect(await screen.findByText('EU Pay Transparency Directive')).toBeTruthy()
    expect(screen.queryByText('UK pay transparency')).toBeNull()
    expect(screen.getByLabelText('Show on career page (Required in EU)')).toBeTruthy()
  })
})
