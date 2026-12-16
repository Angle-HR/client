// The suggestion list says when the lookup failed, rather than "No matches
// found", which is kept for a lookup that really found nothing.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AddressSearchField } from '@/components/auth/address-search-field'

import type { ProductAddressSuggestion } from '@/lib/types'

const FAILED = "Couldn't load suggestions. Try again, or enter the address manually."

function Field({ onSearch }: { onSearch: (query: string) => Promise<ProductAddressSuggestion[]> }) {
  const [value, setValue] = useState('')
  return (
    <AddressSearchField
      label="Business Registered Address"
      value={value}
      onChange={setValue}
      onSearch={onSearch}
      onSelect={vi.fn()}
    />
  )
}

/** Types into the field and lets the debounced lookup settle. */
async function type(text: string) {
  const input = screen.getByRole('textbox')
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: text } })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300)
  })
}

beforeEach(() => vi.useFakeTimers())

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('AddressSearchField', () => {
  it('says the lookup failed when the search throws', async () => {
    render(<Field onSearch={() => Promise.reject(new Error('403'))} />)
    await type('unite')
    expect(screen.getByText(FAILED)).toBeInTheDocument()
    expect(screen.queryByText('No matches found')).not.toBeInTheDocument()
  })

  it('says "No matches found" when the search finds nothing', async () => {
    render(<Field onSearch={() => Promise.resolve([])} />)
    await type('zzzz')
    expect(screen.getByText('No matches found')).toBeInTheDocument()
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument()
  })

  it('drops the failure once a later search works', async () => {
    const onSearch = vi
      .fn<(query: string) => Promise<ProductAddressSuggestion[]>>()
      .mockRejectedValueOnce(new Error('403'))
      .mockResolvedValue([{ place_id: 'p1', description: '1 Unity St, Bristol' }])
    render(<Field onSearch={onSearch} />)

    await type('unite')
    expect(screen.getByText(FAILED)).toBeInTheDocument()

    await type('unity')
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument()
    expect(screen.getByText('1 Unity St, Bristol')).toBeInTheDocument()
  })

  it('asks for more typing below two characters, even after a failure', async () => {
    const onSearch = vi.fn().mockRejectedValue(new Error('403'))
    render(<Field onSearch={onSearch} />)
    await type('unite')
    await type('u')
    expect(screen.getByText('Type to start searching...')).toBeInTheDocument()
  })
})
