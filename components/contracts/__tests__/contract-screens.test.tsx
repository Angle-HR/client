import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ContractEditor } from '@/components/contracts/contract-editor'
import { PublicOfferPage } from '@/components/offers/public-offer-page'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'
import type { ApiContract } from '@/lib/contracts/contract'
import type { ReactElement } from 'react'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/job1/applications/a1/contract',
  useSearchParams: () => new URLSearchParams(),
}))

const OFFERS = '/jobs/job1/applications/a1/offers'
const TEMPLATES = '/hiring/offer-templates'
const DOCUMENT = {
  source: 'template',
  template_id: 't1',
  body: '# Contract\n\nWords',
  fields: [
    { id: 'f1', party: 'candidate', kind: 'text', part: 1, x: 0, y: 30, width: 104, height: 26 },
  ],
} as const

let contract: ApiContract
let calls: FakeRequest[]
let plain: boolean

function reply({ url, method }: FakeRequest): unknown {
  if (url === '/hiring/me') return { user_id: 'u1', permissions: [], company_name: 'Northwind' }
  if (url === '/hiring/people') return [{ user_id: 'u1', name: 'Jerry Demo' }]
  if (url === '/jobs/job1') return { id: 'job1', title: 'Designer' }
  if (url === '/jobs/job1/applications/a1')
    return { id: 'a1', name: 'Sofia Martinez', email: 'sofia@example.com', stage_id: 's1' }
  if (url === OFFERS) return [contract]
  if (url === `${OFFERS}/o1/withdraw`) {
    contract = { ...contract, status: 'withdrawn', withdrawn_at: '2026-12-31', undo_id: 'x1' }
    return contract
  }
  if (url === `${OFFERS}/o1/undo`) {
    contract = { ...contract, status: 'sent', undo_id: '' }
    return contract
  }
  if (url === '/public/offers/t1')
    return {
      title: 'Offer',
      status: 'sent',
      can_respond: true,
      candidate_name: 'Sofia Martinez',
      company: 'Northwind',
      job_title: 'Designer',
      document: plain ? undefined : DOCUMENT,
    }
  if (url === TEMPLATES)
    return [{ id: 't1', name: 'Permanent', body: DOCUMENT.body, visibility: 'company' }]
  return method === 'get' ? [] : {}
}

beforeEach(() => {
  push.mockClear()
  plain = false
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  contract = { id: 'o1', title: 'Designer', status: 'draft', document: { ...DOCUMENT, fields: [] } }
  calls = fakeFetch((request) =>
    /signatures|mailbox/.test(request.url)
      ? json({ error: { code: 'NOT_FOUND' } }, 404)
      : json({ data: reply(request) }),
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const show = (page: ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {page}
    </QueryClientProvider>,
  )
const press = async (name: string, inside?: HTMLElement): Promise<void> => {
  const where = inside ? within(inside) : screen
  const button = await where.findByRole('button', { name })
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
}
const sent = (method: string, url: string) =>
  calls.find((call) => call.method === method && call.url === url)

describe('the contract page', () => {
  it('asks about the company’s signatures before a first send', async () => {
    show(<ContractEditor jobId="job1" appId="a1" />)
    await press('Send Contract')
    const question = await screen.findByRole('dialog', { name: 'Send without company signatures?' })
    await press('Send anyway', question)
    expect(await screen.findByRole('dialog', { name: 'Offer Mail' })).toBeInTheDocument()
    expect(sent('post', `${OFFERS}/o1/send`)).toBeUndefined()
  })

  it('keeps the fields away until there is a contract to put them on', async () => {
    contract = { ...contract, document: undefined }
    show(<ContractEditor jobId="job1" appId="a1" />)
    const toggle = await screen.findByRole('button', { name: 'Show the fields' })
    const panel = () => document.querySelector('[data-open]')!
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(panel()).toHaveAttribute('inert')
    fireEvent.click(screen.getByRole('radio', { name: 'Use a template' }))
    fireEvent.click(screen.getByRole('combobox', { name: /Select a template/ }))
    fireEvent.click(await screen.findByRole('option', { name: /Permanent/ }))
    expect(await screen.findByRole('button', { name: 'Hide the fields' })).toBeInTheDocument()
    expect(panel()).not.toHaveAttribute('inert')
    fireEvent.click(screen.getByRole('button', { name: 'Hide the fields' }))
    expect(panel()).toHaveAttribute('inert')
  })

  it('takes a contract up to 10 MB, PDF or Word', async () => {
    contract = { ...contract, document: undefined }
    show(<ContractEditor jobId="job1" appId="a1" />)
    expect(await screen.findByRole('radio', { name: 'Upload a PDF or Word file' })).toBeChecked()
    expect(screen.getByText('Max 10 MB')).toBeInTheDocument()
    const large = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'Contract.docx')
    const input = document.querySelector('input[type="file"]')!
    fireEvent.change(input, { target: { files: [large] } })
    expect(await screen.findByText('It has to be under 10 MB')).toBeInTheDocument()
    expect(calls.some((call) => call.url.endsWith('/file'))).toBe(false)
  })

  it('draws a checkbox in its field, and no handle to resize it', async () => {
    contract = {
      ...contract,
      document: {
        ...DOCUMENT,
        fields: [
          ...DOCUMENT.fields,
          { ...DOCUMENT.fields[0], id: 'f2', kind: 'checkbox', width: 26 },
        ],
      },
    }
    show(<ContractEditor jobId="job1" appId="a1" />)
    await screen.findByRole('button', { name: 'Candidate checkbox field' })
    const handles = (id: string) =>
      document.querySelectorAll(`[data-field="${id}"] .cursor-nwse-resize`)
    expect(handles('f1')).toHaveLength(1)
    expect(handles('f2')).toHaveLength(0)
  })

  it('saves an uploaded file as a template, with where its fields are', async () => {
    const file = { id: 'file1', filename: 'Contract.pdf', url: '/contract.pdf' }
    contract = {
      ...contract,
      document: { source: 'upload', body: '', file, fields: [...DOCUMENT.fields] },
    }
    show(<ContractEditor jobId="job1" appId="a1" />)
    await press('More actions')
    fireEvent.click(await screen.findByText('Save as template'))
    await press('Save template', await screen.findByRole('dialog'))
    await waitFor(() => expect(sent('post', TEMPLATES)).toBeDefined())
    expect(sentJson(sent('post', TEMPLATES)!)).toMatchObject({
      name: 'Designer',
      file_id: 'file1',
      fields: DOCUMENT.fields,
    })
  })

  it('puts the caret in the signers’ field from anywhere in its box', async () => {
    show(<ContractEditor jobId="job1" appId="a1" />)
    await press('Request signatures')
    const field = await screen.findByLabelText('Email address')
    field.blur()
    fireEvent.mouseDown(field.parentElement!)
    expect(field).toHaveFocus()
  })

  it('shows each signer as a chip that can be taken away', async () => {
    show(<ContractEditor jobId="job1" appId="a1" />)
    await press('Request signatures')
    const field = await screen.findByLabelText('Email address')
    fireEvent.change(field, { target: { value: 'sam@example.com, kim@example.com' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    await press('Remove sam@example.com')
    expect(screen.queryByText('sam@example.com')).toBeNull()
    expect(screen.getByText('kim@example.com')).toBeInTheDocument()
    expect(field).toHaveFocus()
  })

  it('closes an untouched draft without asking, back to the candidate', async () => {
    show(<ContractEditor jobId="job1" appId="a1" />)
    await press('Close the contract')
    expect(push).toHaveBeenCalledWith('/dashboard/jobs/job1/applications?candidate=a1')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('goes to the jobs, or the job’s candidates, from the trail', async () => {
    show(<ContractEditor jobId="job1" appId="a1" />)
    await screen.findByRole('button', { name: 'Close the contract' })
    const trail = screen.getByRole('navigation', { name: 'Breadcrumb' })
    fireEvent.click(within(trail).getByRole('link', { name: 'Jobs' }))
    expect(push).toHaveBeenLastCalledWith('/dashboard/jobs')
    fireEvent.click(within(trail).getByRole('link', { name: /Designer|Job$/ }))
    expect(push).toHaveBeenLastCalledWith('/dashboard/jobs/job1/applications')
  })

  it('goes back to the candidate after saving a draft on the way out', async () => {
    contract = { ...contract, document: undefined }
    show(<ContractEditor jobId="job1" appId="a1" />)
    await press('Close the contract')
    await press('Save draft', await screen.findByRole('dialog'))
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/dashboard/jobs/job1/applications?candidate=a1'),
    )
  })

  it('withdraws only once the email is sent, and can be undone', async () => {
    contract = { ...contract, status: 'sent', sent_at: '2026-12-30T12:00:00Z' }
    show(<ContractEditor jobId="job1" appId="a1" />)
    await press('More actions')
    fireEvent.click(await screen.findByRole('option', { name: 'Withdraw contract' }))
    const dialog = await screen.findByRole('dialog', { name: 'Withdraw contract' })
    expect(within(dialog).getByRole('button', { name: 'Send withdrawal email' })).toBeDisabled()
    fireEvent.click(within(dialog).getByRole('combobox'))
    fireEvent.click(await screen.findByRole('option', { name: 'Role no longer available' }))
    await press('Send withdrawal email', dialog)
    const mail = await screen.findByRole('dialog', { name: 'Contract withdrawal email' })
    expect(sent('post', `${OFFERS}/o1/withdraw`)).toBeUndefined()
    await press('Send', mail)
    expect(await screen.findByText('Contract withdrawn')).toBeInTheDocument()
    expect(sentJson(sent('post', `${OFFERS}/o1/withdraw`)!)).toMatchObject({
      reason: 'Role no longer available',
    })
    // The toolbar has an Undo too, off once it's withdrawn.
    const undo = screen
      .getAllByRole('button', { name: 'Undo' })
      .find((button) => !(button as HTMLButtonElement).disabled)
    fireEvent.click(undo!)
    await waitFor(() => expect(sentJson(sent('post', `${OFFERS}/o1/undo`)!)).toBeTruthy())
    expect(await screen.findByText(/^Sent to Sofia on 30 December 2026/)).toBeInTheDocument()
  })
})

describe('the candidate’s contract page', () => {
  it('stops at an empty field, then submits what was filled in', async () => {
    show(<PublicOfferPage token="t1" />)
    expect(await screen.findByText(/1 required field left/)).toBeInTheDocument()
    await press('Next')
    await press('Next')
    expect(await screen.findByText('This field is required')).toBeInTheDocument()
    fireEvent.change(document.querySelector('[data-field="f1"] input')!, {
      target: { value: 'Yes' },
    })
    expect(screen.queryByText('This field is required')).toBeNull()
    await press('Finish')
    const dialog = await screen.findByRole('dialog', { name: 'Submit contract' })
    expect(within(dialog).getByRole('button', { name: 'Sign & submit' })).toBeDisabled()
    // No signature field on this one, so the name is typed here.
    fireEvent.change(within(dialog).getByLabelText('Type your full name to sign'), {
      target: { value: 'Sofia Martinez' },
    })
    fireEvent.click(within(dialog).getByRole('checkbox'))
    await press('Sign & submit', dialog)
    await waitFor(() =>
      expect(
        calls.some(
          (call) =>
            call.method === 'post' &&
            call.url.startsWith('/public/offers/t1') &&
            String(call.body).includes('"f1":"Yes"'),
        ),
      ).toBe(true),
    )
  })
  it('answers an offer of words alone with only what the API takes today', async () => {
    plain = true
    show(<PublicOfferPage token="t1" />)
    await press('Finish')
    const dialog = await screen.findByRole('dialog', { name: 'Submit contract' })
    fireEvent.change(within(dialog).getByLabelText('Type your full name to sign'), {
      target: { value: 'Sofia Martinez' },
    })
    fireEvent.click(within(dialog).getByRole('checkbox'))
    await press('Sign & submit', dialog)
    await waitFor(() => expect(calls.some((call) => call.method === 'post')).toBe(true))
    expect(sentJson(calls.find((call) => call.method === 'post')!)).toEqual({
      full_name: 'Sofia Martinez',
      consent: true,
    })
  })
})
