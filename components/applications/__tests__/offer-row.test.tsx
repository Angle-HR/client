import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { OfferRow } from '@/components/applications/offer-row'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'
import { toOffer } from '@/lib/applications/communications'

import type { FakeRequest } from '@/lib/__tests__/fake-fetch'
import type { ContractSigner } from '@/lib/contracts/contract'

let calls: FakeRequest[] = []

beforeEach(() => {
  calls = fakeFetch(({ url }) =>
    json({
      data: url.endsWith('/audit')
        ? [{ id: 'e1', type: 'sent', created_at: '2026-12-31T19:52:00' }]
        : [],
    }),
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function show(row: Parameters<typeof toOffer>[0], actions = {}): void {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <OfferRow
        jobId="j1"
        appId="a1"
        offer={toOffer({
          id: 'o1',
          title: 'Senior Product Designer',
          compensation: 'GBP 30,000 a year',
          start_date: '2027-01-15',
          created_at: '2026-12-30T10:00:00',
          sent_at: '2026-12-31T19:52:00',
          status: 'sent',
          ...row,
        })}
        candidateName="Yusuf Adeyemi"
        contractLabel="Edit Contract"
        {...actions}
      />
    </QueryClientProvider>,
  )
}

describe('an offer’s row', () => {
  it('has an icon, its terms and where it stands', () => {
    show({})
    expect(document.querySelector('time')).toBeNull()
    expect(screen.getByText('GBP 30,000 a year')).toBeInTheDocument()
    expect(screen.getByText('Starts 15 Jan 2027')).toBeInTheDocument()
    expect(document.querySelector('[data-status=info]')).toHaveTextContent('Sent')
  })

  it('shows its history on a click, asked for only then', async () => {
    show({})
    const title = screen.getByRole('button', { name: 'Senior Product Designer' })
    expect(title).toHaveAttribute('aria-expanded', 'false')
    const asked = () => calls.filter((call) => call.url.endsWith('/audit'))
    expect(asked()).toHaveLength(0)
    fireEvent.click(title)
    expect(title).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByText(/Offer sent/)).toBeInTheDocument()
    expect(asked()).toHaveLength(1)
  })

  it('keeps Resend and Withdraw in its menu', () => {
    const onResend = vi.fn()
    const onWithdraw = vi.fn()
    show({}, { onContract: vi.fn(), onResend, onWithdraw })
    expect(screen.getByRole('button', { name: /^Edit Contract/ })).toBeInTheDocument()
    const more = screen.getByRole('button', { name: /More options/ })
    fireEvent.click(more)
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Resend'))
    expect(onResend).toHaveBeenCalledOnce()
    fireEvent.click(more)
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Withdraw'))
    expect(onWithdraw).toHaveBeenCalledOnce()
  })

  it('has nothing to open while it is a draft', () => {
    show({ status: 'draft', sent_at: '' }, { onSend: vi.fn(), onContract: vi.fn() })
    expect(document.querySelector('[aria-expanded]')).toBeNull()
    expect(screen.queryByRole('button', { name: /More options/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^Send/ })).toBeInTheDocument()
  })

  it('lists who has signed and who hasn’t', () => {
    const signer = (name: string, signedAt = ''): ContractSigner => ({
      id: name,
      name,
      email: `${name}@open.hr`,
      status: signedAt ? 'signed' : 'waiting',
      signedAt,
      values: {},
    })
    const signers = [signer('Alice Morgan', '2026-12-30T10:00:00'), signer('Bob Okafor')]
    const list = () =>
      [...screen.getByText('Signatures').nextElementSibling!.querySelectorAll('li')].map(
        (item) => item.textContent,
      )
    show({}, { signers })
    expect(list()).toEqual([
      expect.stringMatching(/^YNot signed:Yusuf Adeyemi.*Not signed yet$/),
      expect.stringMatching(/^ASigned:Alice Morgan.*Signed 30 Dec 2026$/),
      expect.stringMatching(/^BNot signed:Bob Okafor.*Not signed yet$/),
    ])
    cleanup()
    // Asked for before it's sent.
    show({ status: 'draft', sent_at: '' }, { signers })
    expect(list()[0]).toContain('Not sent to them yet')
    expect(screen.queryByText('History')).toBeNull()
    cleanup()
    show({ status: 'withdrawn' }, { signers })
    expect(list()[2]).toContain('Didn’t sign')
  })

  it('says who signed, and why one was declined', () => {
    show({ status: 'signed', signed_at: '2026-12-31T20:10:00', signed_name: 'Yusuf Adeyemi' })
    expect(screen.getByText('31 Dec 2026, 20:10 by Yusuf Adeyemi')).toBeInTheDocument()
    cleanup()
    show({ status: 'declined', declined_at: '2026-12-31T20:10:00', decline_reason: 'Too far' })
    expect(screen.getByText('Too far')).toBeInTheDocument()
  })
})
