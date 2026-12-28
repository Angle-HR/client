// Figma's "Business Verification and reverification" (6039:71863), from the
// sidebar to what is sent, run in the real dashboard shell against the mock
// API's own rules (scripts/mock-api/verification.mjs).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import DashboardLayout from '@/app/dashboard/layout'
import DashboardPage from '@/app/dashboard/page'
import VerificationPage from '@/app/dashboard/verification/page'
import LoginPage from '@/app/login/page'
import { ComplianceStatus } from '@/components/jobs/create/compliance-status'
import { IDLE_LIMIT_MS } from '@/components/verification/company-inactive-dialogs'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'
import { sessionLeft, sessionStatus, signedOut } from '@/lib/session'

import {
  findPlaces,
  placeDetails,
  submitVerification,
  verificationFor,
} from '../../../scripts/mock-api/verification.mjs'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'
import type { ApiKybState } from '@/lib/organization/api-types'
import type { ReactNode } from 'react'

const replace = vi.fn()
const router = { push: vi.fn(), replace, back: vi.fn(), prefetch: vi.fn() }
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}))
const buildFeedbackMailto = vi.hoisted(() => vi.fn(() => '#mail'))
vi.mock('@/lib/feedback', () => ({ buildFeedbackMailto }))

const VERIFIED: ApiKybState = {
  kind: 'business',
  status: 'verified',
  display: 'verified',
  country_code: 'GB',
}
const COUNTRIES = [
  { id: 'c-uk', name: 'United Kingdom', slug: 'united-kingdom', region: 'uk', icon_key: 'flag-uk' },
]
const SIGNUP = {
  status: 'completed',
  account_type: 'business',
  profile: {
    account_type: 'business',
    legal_business_name: 'ANGLE',
    legal_full_name: 'Sam Example',
    country_id: 'c-uk',
  },
  address: {
    country_id: 'c-uk',
    line_1: '1 Example Street',
    city: 'London',
    post_code: 'EC1A 1AA',
    formatted_address: '1 Example Street, London, EC1A 1AA',
    identification: { registration_number: '87654321' },
  },
}

let kyb: ApiKybState
let google: 'answers' | 'refuses'
let calls: FakeRequest[]
let client: QueryClient

beforeEach(() => {
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
  window.localStorage.clear()
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'test-key')
  google = 'answers'
  replace.mockReset()
  buildFeedbackMailto.mockClear()
  calls = fakeFetch((request) => {
    const { url, method } = request
    if (url.includes('googleapis')) {
      if (google === 'refuses') return json({}, 403)
      return json(
        url.includes('autocomplete')
          ? findPlaces(sentJson<{ input: string }>(request).input)
          : placeDetails,
      )
    }
    if (url === '/organization/verification') {
      if (method === 'post') {
        const { refused, state } = submitVerification(kyb, sentJson(request))
        if (refused) {
          const { status, ...error } = refused
          return json({ error }, status)
        }
        kyb = verificationFor(state, VERIFIED)
      }
      return json({ data: kyb })
    }
    const answers: Record<string, unknown> = {
      '/auth/me': { id: 'u1', email: 'sam@example.com', onboarding: { status: 'completed' } },
      '/hiring/me': { user_id: 'u1', company_name: 'ANGLE', permissions: [] },
      '/onboarding/status': SIGNUP,
      '/countries': COUNTRIES,
    }
    return json({ data: answers[url] ?? [] })
  })
})
afterEach(() => {
  cleanup()
  sessionLeft()
  window.location.hash = ''
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function show(state: string, page: ReactNode = <DashboardPage />) {
  kyb = verificationFor(state, VERIFIED)
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <DashboardLayout>{page}</DashboardLayout>
    </QueryClientProvider>,
  )
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } })
const sent = () =>
  calls.filter((call) => call.url === '/organization/verification' && call.method === 'post')

async function openForm(state: string, action: string) {
  show(state)
  fireEvent.click(await screen.findByRole('button', { name: action }))
  const dialog = await screen.findByRole('dialog', { name: 'Account Re-Verification' })
  await waitFor(() => expect(field('Legal Business Name')).toHaveValue('ANGLE'))
  return dialog
}

function chooseCountry(name: string) {
  fireEvent.click(screen.getByRole('combobox', { name: /Business Country of Residence/ }))
  fireEvent.click(screen.getByRole('option', { name: new RegExp(name) }))
}

describe('the sidebar, for each state of the check', () => {
  it.each([
    [
      'name_mismatch',
      'Account Verification Failed',
      "Company name doesn't match registry record",
      'Try Again',
    ],
    [
      'address_mismatch',
      "Address doesn't match",
      "Registered business address doesn't match the registry record.",
      'Update address',
    ],
    [
      'number_not_found',
      'Registration number not found',
      'Check for a typo or the wrong country selected',
      'Try Again',
    ],
    // No card of its own in Figma.
    [
      'wrong_country',
      'Registration number not found',
      'Check for a typo or the wrong country selected',
      'Try Again',
    ],
  ])('%s shows its red card', async (state, title, body, action) => {
    show(state)
    const card = await screen.findByRole('region', { name: title })
    expect(card).toHaveTextContent(`${title}${body}${action}`)
    expect(screen.queryByRole('button', { name: 'Verification in progress' })).toBeNull()
    expect(screen.queryByText(/reviewing your account/)).toBeNull()
  })

  it('pending opens the note that it is in progress', async () => {
    show('pending')
    fireEvent.click(await screen.findByRole('button', { name: 'Verification in progress' }))
    const dialog = screen.getByRole('dialog', { name: 'Verification in progress' })
    expect(dialog).toHaveAccessibleDescription(
      "We're reviewing your details and will follow up shortly.",
    )
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('asks for more details in the yellow bar, still in progress', async () => {
    show('more_info')
    expect(
      await screen.findByText(
        'We need a few more details to verify your account. Check your email for the next steps.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verification in progress' })).toBeInTheDocument()
  })

  it('a company never checked can start, with its sign-up answers filled in', async () => {
    show('not_started')
    fireEvent.click(await screen.findByRole('button', { name: 'Verify your company' }))
    expect(screen.getByRole('dialog', { name: 'Account Verification' })).toBeInTheDocument()
    await waitFor(() => expect(field('Company Registration Number')).toHaveValue('87654321'))
    expect(field('Business Registered Address')).toHaveValue('1 Example Street, London, EC1A 1AA')
  })
})

describe('Company Account verified', () => {
  it('shows once, on the visit after the check passed', async () => {
    const first = show('pending')
    await screen.findByRole('button', { name: 'Verification in progress' })
    first.unmount()

    const second = show('verified')
    expect(await screen.findByText('Company Account verified')).toBeInTheDocument()
    second.unmount()

    show('verified')
    await screen.findByRole('button', { name: 'Send us feedback' })
    expect(screen.queryByText('Company Account verified')).toBeNull()
  })

  it('is not kept for later by someone who signed out', async () => {
    const first = show('pending')
    await screen.findByRole('button', { name: 'Verification in progress' })
    first.unmount()
    act(() => signedOut())
    act(() => sessionLeft())
    expect(Object.keys(localStorage)).toEqual([])

    show('verified')
    await screen.findByRole('button', { name: 'Send us feedback' })
    expect(screen.queryByText('Company Account verified')).toBeNull()
  })
})

describe('Try Again', () => {
  it('starts from the company name alone', async () => {
    await openForm('name_mismatch', 'Try Again')
    expect(field('Legal Full Name')).toHaveValue('')
    expect(field('Business Identification Number')).toHaveValue('')
    expect(field('Business Registered Address')).toHaveAttribute('placeholder', 'Search address')
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
  })

  it('names what is wrong, and turns Continue into Submit', async () => {
    await openForm('number_not_found', 'Try Again')
    chooseCountry('United Kingdom')
    expect(field('Company Registration Number')).toBeInTheDocument()
    // Both at once: a number that can't be one, and an address nobody knows.
    type('Company Registration Number', '12')
    type('Business Registered Address', '1245, jogo Street, Idk')
    press('Continue')
    expect(await screen.findByText('Enter a valid identification number')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid registered Business address')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit' })).toBeInTheDocument()
    expect(sent()).toHaveLength(0)
  })

  it('offers the verified address, sends the one chosen, and says it was submitted', async () => {
    await openForm('name_mismatch', 'Try Again')
    chooseCountry('United Kingdom')
    type('Company Registration Number', '12345678')
    press('Enter address manually')
    expect(screen.queryByRole('button', { name: 'Enter address manually' })).toBeNull()
    type('Address', 'Shelton Street, 71-75')
    type('City', 'London')
    type('State/ County', 'England')
    type('Post/Zip Code', 'WC2H 9JQ')
    press('Continue')

    expect(await screen.findByRole('heading', { name: 'Address verification' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^Suggested address:/ })).toBeChecked()
    expect(sent()).toHaveLength(0)
    press('Submit')

    const done = await screen.findByRole('dialog', { name: 'Account Re-Verification submitted' })
    expect(done).toHaveAccessibleDescription(
      "We've received your updated details. We'll review them and follow up shortly.",
    )
    expect(sentJson(sent()[0]!)).toEqual({
      country_code: 'GB',
      legal_name: 'ANGLE',
      registration_number: '12345678',
      address: {
        line1: '71-75 Shelton Street',
        city: 'London',
        region: 'England',
        post_code: 'WC2H 9JQ',
        country: 'GB',
      },
    })
    expect(screen.getByRole('button', { name: 'Verification in progress' })).toBeInTheDocument()
  })

  it('goes back from the address check with everything still typed', async () => {
    await openForm('name_mismatch', 'Try Again')
    chooseCountry('United Kingdom')
    type('Company Registration Number', '12345678')
    type('Business Registered Address', '71 Shelton')
    press('Continue')
    await screen.findByRole('heading', { name: 'Address verification' })
    press('Back')
    expect(field('Business Registered Address')).toHaveValue('71 Shelton')
    expect(field('Company Registration Number')).toHaveValue('12345678')
  })

  it('says an address it can’t find, then lets the person insist', async () => {
    await openForm('name_mismatch', 'Try Again')
    chooseCountry('United Kingdom')
    type('Company Registration Number', '12345678')
    press('Enter address manually')
    type('Address', '71-75 Koko Street')
    type('City', 'London')
    press('Continue')
    expect(await screen.findByText('We can’t verify your Address')).toBeInTheDocument()
    for (const name of ['Address', 'State/ County', 'Post/Zip Code', 'City']) {
      expect(field(name)).toHaveAttribute('aria-invalid', 'true')
    }
    expect(sent()).toHaveLength(0)
    press('Submit')
    await screen.findByRole('dialog', { name: 'Account Re-Verification submitted' })
    expect(sent()).toHaveLength(1)
  })

  it('still submits while Google refuses lookups', async () => {
    google = 'refuses'
    await openForm('name_mismatch', 'Try Again')
    chooseCountry('United Kingdom')
    type('Company Registration Number', '12345678')
    type('Business Registered Address', '5 New Road, Leeds')
    press('Continue')
    await screen.findByRole('dialog', { name: 'Account Re-Verification submitted' })
    expect(sentJson(sent()[0]!)).toMatchObject({ address: { line1: '5 New Road, Leeds' } })
  })

  it('stays open on the field the registry still disagrees with', async () => {
    google = 'refuses'
    await openForm('name_mismatch', 'Try Again')
    chooseCountry('United Kingdom')
    type('Company Registration Number', '00000000')
    type('Business Registered Address', '5 New Road, Leeds')
    press('Continue')
    expect(await screen.findByText('Enter a valid identification number')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Account Re-Verification' })).toBeInTheDocument()
    expect(field('Business Registered Address')).toHaveValue('5 New Road, Leeds')
  })

  it('shows the verified banner, not "submitted", when it passes at once', async () => {
    google = 'refuses'
    await openForm('name_mismatch', 'Try Again')
    chooseCountry('United Kingdom')
    type('Company Registration Number', '11112222')
    type('Business Registered Address', '5 New Road, Leeds')
    press('Continue')
    expect(await screen.findByText('Company Account verified')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('Update address', () => {
  it('has everything but the address, and keeps Continue on its error', async () => {
    await openForm('address_mismatch', 'Update address')
    await waitFor(() => expect(field('Company Registration Number')).toHaveValue('87654321'))
    expect(field('Legal Full Name')).toHaveValue('Sam Example')
    expect(field('Business Registered Address')).toHaveValue('')
    press('Continue')
    expect(await screen.findByText('Enter a valid registered Business address')).toBeInTheDocument()
    // Figma oddity: Submit everywhere else.
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
    press('Enter address manually')
    press('Continue')
    expect(await screen.findByRole('button', { name: 'Submit' })).toBeInTheDocument()
  })
})

describe('Company Status Inactive', () => {
  const block = () => screen.findByRole('dialog', { name: 'Company Status Inactive' })

  it('has one way on: no close button, Escape or press outside', async () => {
    show('inactive_entity')
    const dialog = await block()
    expect(dialog).toHaveTextContent(
      "Our registry check shows this company as dissolved, inactive, or insolvent. This could mean the business has genuinely closed, or that the registration details entered belong to a defunct entity.Because of this, we're not able to verify your account automatically. Please contact support with your company registration number and country. We'll review the record manually and follow up.",
    )
    expect(within(dialog).getAllByRole('button')).toHaveLength(1)
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(document.querySelector('div[aria-hidden="true"].fixed')!)
    expect(await block()).toBeInTheDocument()
  })

  it('support can only send or go back', async () => {
    show('inactive_entity')
    await block()
    press('Contact support')
    const support = screen.getByRole('dialog', { name: 'Support' })
    expect(
      within(support)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Back', 'Send'])
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('dialog', { name: 'Support' })).toBeInTheDocument()
    press('Back')
    expect(await block()).toBeInTheDocument()
  })

  it('sending signs out, and sign-in tells the truth about the message', async () => {
    show('inactive_entity')
    await block()
    press('Contact support')
    fireEvent.change(field('How can we help?'), { target: { value: 'This is wrong' } })
    press('Send')
    await waitFor(() => expect(sessionStatus()).toBe('left'))
    expect(buildFeedbackMailto).toHaveBeenCalledWith({
      subject: 'Open HR support',
      message: 'This is wrong',
    })
    cleanup()
    render(<LoginPage />)
    expect(screen.getByText('Send the message from your email app.')).toBeInTheDocument()
  })

  it('goes to sign-in after two minutes of nothing, but not over a waiting message', async () => {
    show('inactive_entity')
    await block()
    vi.useFakeTimers()
    fireEvent.pointerMove(window)
    await act(() => vi.advanceTimersByTimeAsync(IDLE_LIMIT_MS - 1000))
    fireEvent.keyDown(window, { key: 'a' })
    await act(() => vi.advanceTimersByTimeAsync(IDLE_LIMIT_MS - 1000))
    expect(sessionStatus()).toBe('live')

    press('Contact support')
    fireEvent.change(field('How can we help?'), { target: { value: 'Half a sent' } })
    await act(() => vi.advanceTimersByTimeAsync(IDLE_LIMIT_MS * 3))
    expect(sessionStatus()).toBe('live')

    fireEvent.change(field('How can we help?'), { target: { value: '' } })
    await act(() => vi.advanceTimersByTimeAsync(IDLE_LIMIT_MS + 1000))
    expect(sessionStatus()).toBe('left')
  })

  it('a re-verification that finds it inactive ends in the block', async () => {
    google = 'refuses'
    await openForm('number_not_found', 'Try Again')
    chooseCountry('United Kingdom')
    type('Company Registration Number', '99999999')
    type('Business Registered Address', '5 New Road, Leeds')
    press('Continue')
    expect(await block()).toBeInTheDocument()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
  })
})

describe('sign-in after a sent message', () => {
  it('has Figma’s words once support can receive one', () => {
    signedOut('support-sent')
    render(<LoginPage />)
    expect(screen.getByText('Message sent. Support will follow up shortly.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(document.querySelector('[data-toast="shown"]')).toBeNull()
  })

  it('says nothing after an ordinary sign-out', () => {
    signedOut()
    render(<LoginPage />)
    expect(document.querySelector('[data-toast]')).toBeNull()
  })
})

describe('/dashboard/verification', () => {
  it('opens a company’s form over the dashboard', async () => {
    show('address_mismatch', <VerificationPage />)
    expect(
      await screen.findByRole('dialog', { name: 'Account Re-Verification' }),
    ).toBeInTheDocument()
    expect(replace).toHaveBeenCalledWith('/dashboard')
  })
})

describe('Fix this on the Publish step', () => {
  const fixThis = () => (
    <ComplianceStatus
      state="unverified"
      bullets={['Unverified account can’t post job']}
      links={['/dashboard/verification']}
    />
  )
  /** Clicks the link, and says whether it would have left the page. */
  async function follow(init: MouseEventInit = {}): Promise<boolean> {
    // The red card shows once the check has loaded.
    await screen.findByRole('region', { name: "Address doesn't match" })
    const link = screen.getByRole('link', { name: 'Fix this' })
    let left = false
    const stop = (event: Event) => {
      left = !event.defaultPrevented
      event.preventDefault()
    }
    window.addEventListener('click', stop)
    fireEvent.click(link, init)
    window.removeEventListener('click', stop)
    return left
  }

  it('opens the form over the step, and closing it stays there', async () => {
    show('address_mismatch', fixThis())
    expect(await follow()).toBe(false)
    const form = await screen.findByRole('dialog', { name: 'Account Re-Verification' })
    fireEvent.click(within(form).getByRole('button', { name: /close/i }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('link', { name: 'Fix this' })).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
    expect(router.push).not.toHaveBeenCalled()
  })

  it('a Command-click keeps the link’s own page', async () => {
    show('address_mismatch', fixThis())
    expect(await follow({ metaKey: true })).toBe(true)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
