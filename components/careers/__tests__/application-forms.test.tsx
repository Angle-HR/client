// The two public addresses of a job each have an application form. This holds what a candidate can
// do on both, down to the request that is sent, and the few things that differ between them.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PlainApplyPage } from '@/components/careers/plain-apply-page'
import { PublicJobPage } from '@/components/careers/public-job-page'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'

let search = ''
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(search) }))

const QUESTIONS = [
  { id: 'q-cv', key: 'autofill', type: 'autofill_resume', label: 'Autofill with resume' },
  { id: 'q-name', key: 'name', type: 'short_text', label: 'Full name', required: true },
  { id: 'q-mail', key: 'mail', type: 'email', label: 'Email', description: 'We reply here' },
  { id: 'q-tel', key: 'tel', type: 'phone_number', label: 'Phone' },
  { id: 'q-file', key: 'file', type: 'file_upload', label: 'Resume', required: true },
]

let markets: string[]
let consentRequired: boolean
let questions: unknown[]
let submitted: () => Response | Promise<Response>
let calls: FakeRequest[]

const sent = () => calls.filter((call) => call.method === 'post' && /applications$/.test(call.url))
const sentBody = (at = -1) => sentJson<Record<string, unknown>>(sent().at(at)!)

beforeEach(() => {
  search = ''
  markets = ['UK']
  consentRequired = false
  questions = QUESTIONS.slice(1, 4)
  submitted = () => json({ data: { id: 'a1' } }, 201)
  calls = fakeFetch((request) => {
    if (request.method === 'put') return new Response(null, { status: 200 })
    if (/uploads$/.test(request.url)) {
      return json({ data: { url: 'https://files.test/one', token: 'token-1' } })
    }
    if (request.method === 'post') {
      // As the real API: every application needs an ISO country, and EU isn't one.
      const { candidate_country: country } = sentJson<{ candidate_country?: string }>(request)
      const fields = [{ path: 'candidate_country', message: 'choose your country' }]
      if (!country || country === 'EU')
        return json({ error: { message: 'x', details: { fields } } }, 400)
      return submitted()
    }
    return json({
      data: {
        state: 'open',
        accepting: true,
        consent_required: consentRequired,
        markets,
        privacy_notice_url: 'https://acme.test/privacy',
        job: { title: 'Designer', company: 'Acme', questions },
      },
    })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const ADDRESSES = [
  {
    address: '/company/acme/jobs/p1',
    page: <PublicJobPage slug="acme" jobId="p1" />,
    submit: 'SUBMIT APPLICATION',
    received: 'Your application was received successfully.',
    country: /Country you are applying from/,
  },
  {
    address: '/j/p1/apply',
    page: <PlainApplyPage publicId="p1" />,
    submit: 'Submit application',
    received: 'Your application for Designer was received successfully.',
    country: /Country you live in/,
  },
]

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
/** The picker of either address: the design system's searchable list, or a plain select. */
const picker = (label: RegExp) => screen.getByRole('combobox', { name: label, hidden: true })
function countries(label: RegExp): string[] {
  const field = picker(label)
  if (field instanceof HTMLSelectElement) return [...field.options].map((option) => option.text)
  fireEvent.click(field)
  return screen.getAllByRole('option', { hidden: true }).map((option) => option.textContent)
}
function pickCountry(label: RegExp, name: string): void {
  const field = picker(label)
  if (field instanceof HTMLSelectElement) {
    const found = [...field.options].find((option) => option.text === name)!
    fireEvent.change(field, { target: { value: found.value } })
    return
  }
  fireEvent.click(field)
  fireEvent.click(screen.getByRole('option', { name, hidden: true }))
}
const tick = (name: RegExp) => fireEvent.click(screen.getByRole('checkbox', { name, hidden: true }))

describe.each(ADDRESSES)('the application form at $address', (at) => {
  const send = () => fireEvent.click(screen.getByRole('button', { name: at.submit, hidden: true }))
  async function open() {
    render(<QueryClientProvider client={new QueryClient()}>{at.page}</QueryClientProvider>)
    await screen.findByLabelText(/privacy notice/)
  }

  it('sends what was typed, picked and ticked', async () => {
    search = 'src=linkedin'
    consentRequired = true
    questions = QUESTIONS.slice(1)
    await open()
    type(/Full name/, 'Ada Test')
    type(/Email/, 'ada@example.com')
    type(/Phone/, '07700 900123')
    fireEvent.change(screen.getByLabelText(/Resume/, { selector: 'input' }), {
      target: { files: [new File(['cv'], 'cv.pdf', { type: 'application/pdf' })] },
    })
    tick(/privacy notice/)
    tick(/I consent to Acme/)
    send()
    await screen.findByText(at.received)
    expect(sent()).toHaveLength(1)
    expect(sentBody()).toEqual({
      answers: {
        'q-name': 'Ada Test',
        'q-mail': 'ada@example.com',
        'q-tel': '+447700900123',
        'q-file': 'token-1',
      },
      candidate_country: 'GB',
      privacy_notice_acknowledged: true,
      consent: true,
      source: 'linkedin',
    })
  })

  it('asks for no consent, and records none, when the job does not need it', async () => {
    await open()
    expect(screen.queryByLabelText(/I consent/)).toBeNull()
    type(/Full name/, 'Ada Test')
    tick(/privacy notice/)
    send()
    await screen.findByText(at.received)
    expect(sentBody()).toMatchObject({ privacy_notice_acknowledged: true, consent: false })
    expect(sentBody()).not.toHaveProperty('source')
  })

  it('sends nothing while something is missing, says what, and stops saying it once changed', async () => {
    consentRequired = true
    questions = QUESTIONS.slice(1)
    await open()
    type(/Email/, 'ada@')
    send()
    const wrong = {
      email: 'Please enter a valid email address.',
      file: 'Attach a file for "Resume".',
      privacy: 'Confirm that you have read the privacy notice.',
      consent: 'Give your consent to continue.',
    }
    for (const message of Object.values(wrong)) expect(screen.getByText(message)).toBeTruthy()
    expect(screen.getByLabelText(/Full name/)).toHaveAttribute('aria-invalid', 'true')
    expect(sent()).toHaveLength(0)

    type(/Full name/, 'Ada')
    type(/Email/, 'ada@example.com')
    tick(/privacy notice/)
    tick(/I consent/)
    expect(screen.getByLabelText(/Full name/)).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText(wrong.email)).toBeNull()
    expect(screen.queryByText(wrong.privacy)).toBeNull()
    expect(screen.queryByText(wrong.consent)).toBeNull()
    expect(screen.getByText(wrong.file)).toBeTruthy()
  })

  it('puts the server’s message on its question, and keeps what was typed', async () => {
    await open()
    type(/Full name/, 'Ada')
    tick(/privacy notice/)
    submitted = () =>
      json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'x',
            details: { fields: [{ path: 'answers.q-name', message: 'is too short' }] },
          },
        },
        400,
      )
    send()
    await screen.findByText('is too short')
    expect(screen.getByText('Check the highlighted answers and try again.')).toBeTruthy()
    expect(screen.getByLabelText(/Full name/)).toHaveValue('Ada')
    expect(screen.getByLabelText(/Full name/)).toHaveAttribute('aria-invalid', 'true')
  })

  it.each([
    [
      'a message about something else',
      {
        code: 'VALIDATION_ERROR',
        message: 'x',
        details: { fields: [{ path: 'candidate_country', message: 'choose your country' }] },
      },
      'choose your country',
    ],
    ['a message with no fields', { code: 'CLOSED', message: 'It has closed' }, 'It has closed'],
  ])('shows %s above the button', async (_, error, shown) => {
    await open()
    type(/Full name/, 'Ada')
    tick(/privacy notice/)
    submitted = () => json({ error }, 422)
    send()
    expect(await screen.findByText(shown)).toBeTruthy()
  })

  it('after a lost connection, Submit again repeats the same request', async () => {
    await open()
    type(/Full name/, 'Ada')
    tick(/privacy notice/)
    submitted = () => Promise.reject(new TypeError('Failed to fetch'))
    send()
    await screen.findByText("We couldn't send your application. Try again.")
    let arrive: (response: Response) => void = () => {}
    submitted = () => new Promise((resolve) => (arrive = resolve))
    send()
    await waitFor(() => expect(sent()).toHaveLength(2))
    expect(screen.queryByText("We couldn't send your application. Try again.")).toBeNull()
    await act(async () => arrive(json({ data: { id: 'a1' } }, 201)))
    await screen.findByText(at.received)
    const keys = sent().map((call) => call.headers.get('Idempotency-Key'))
    expect(keys).toEqual([keys[0], keys[0]])
    expect(sent()[1]!.body).toBe(sent()[0]!.body)
  })

  it('cannot be sent twice while it is on its way', async () => {
    await open()
    type(/Full name/, 'Ada')
    tick(/privacy notice/)
    let arrive: (response: Response) => void = () => {}
    submitted = () => new Promise((resolve) => (arrive = resolve))
    send()
    await waitFor(() => expect(document.querySelector('button[type=submit]')).toBeDisabled())
    await act(async () => arrive(json({ data: { id: 'a1' } }, 201)))
    expect(await screen.findByText(at.received)).toBeTruthy()
    expect(sent()).toHaveLength(1)
  })

  it('a job in several countries: one has to be picked, and phone numbers are read as that one', async () => {
    markets = ['UK', 'NG']
    await open()
    type(/Full name/, 'Ada')
    type(/Phone/, '0803 123 4567')
    tick(/privacy notice/)
    send()
    expect(picker(at.country)).toHaveAttribute('aria-invalid', 'true')
    expect(sent()).toHaveLength(0)
    pickCountry(at.country, 'Nigeria')
    expect(picker(at.country)).not.toHaveAttribute('aria-invalid', 'true')
    send()
    await screen.findByText(at.received)
    expect(sentBody()).toMatchObject({
      candidate_country: 'NG',
      answers: { 'q-tel': '+2348031234567' },
    })
  })

  it.each([
    ['open anywhere', [], 'Nigeria', 'NG'],
    ['in the EU', ['EU'], 'France', 'FR'],
    ['in the UK and the EU', ['UK', 'EU'], 'Ireland', 'IE'],
  ])('a job %s can be applied to, once a country is picked', async (_, open_in, name, code) => {
    markets = open_in
    await open()
    type(/Full name/, 'Ada')
    tick(/privacy notice/)
    send()
    expect(sent()).toHaveLength(0)
    expect(screen.getByText('Select the country you live in.')).toBeTruthy()
    expect(picker(/^Country/)).toHaveAttribute('aria-invalid', 'true')
    expect(countries(/^Country/)).not.toContain('European Union')
    fireEvent.keyDown(picker(/^Country/), { key: 'Escape' })
    pickCountry(/^Country/, name)
    expect(screen.queryByText('Select the country you live in.')).toBeNull()
    send()
    await screen.findByText(at.received)
    expect(sentBody()).toMatchObject({ candidate_country: code })
  })
})

describe('what differs between the two addresses', () => {
  const show = async (at: number) => {
    render(
      <QueryClientProvider client={new QueryClient()}>{ADDRESSES[at]!.page}</QueryClientProvider>,
    )
    await screen.findByLabelText(/privacy notice/)
  }
  it('/company asks for a country unless the job is in just one, and offers only the job’s own', async () => {
    await show(0)
    expect(screen.queryByRole('combobox', { hidden: true })).toBeNull()
    cleanup()
    markets = ['UK', 'NG']
    await show(0)
    expect(countries(/^Country you are applying from/)).toEqual(['Nigeria', 'United Kingdom'])
    cleanup()
    markets = ['UK', 'EU']
    await show(0)
    expect(countries(/^Country you are applying from/)).toHaveLength(1 + 27)
    cleanup()
    markets = []
    await show(0)
    expect(countries(/^Country you live in/).length).toBeGreaterThan(190)
    fireEvent.click(screen.getByRole('button', { name: 'SUBMIT APPLICATION', hidden: true }))
    expect(picker(/^Country you live in/)).toHaveAccessibleDescription(
      'Select the country you live in.',
    )
  })

  it('/j always asks, from every country, filled in when the job has one', async () => {
    await show(1)
    expect(countries(ADDRESSES[1]!.country).length).toBeGreaterThan(190)
    expect(screen.getByRole('combobox')).toHaveValue('GB')
    cleanup()
    markets = []
    await show(1)
    expect(screen.getByRole('combobox')).toHaveValue('')
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }))
    expect(screen.getByText('Select the country you live in.')).toBeTruthy()
  })

  it('only /company draws the resume autofill button', async () => {
    questions = QUESTIONS
    await show(0)
    expect(screen.getByText('Autofill with resume')).toBeTruthy()
    cleanup()
    await show(1)
    expect(screen.queryByText('Autofill with resume')).toBeNull()
    // Not drawn, so not asked for either, even when the job marks it as required.
    cleanup()
    questions = [{ ...QUESTIONS[0], required: true }, QUESTIONS[1]]
    await show(1)
    type(/Full name/, 'Ada')
    tick(/privacy notice/)
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }))
    expect(await screen.findByRole('heading', { name: 'Thank you' })).toBeTruthy()
  })
})
