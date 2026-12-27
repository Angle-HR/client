import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AreaSearchField } from '../create/area-search-field'

const HINT = /City suggestions aren’t loading right now/

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'test-key'))
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

function type(text: string) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Country' }), { target: { value: text } })
}

describe('AreaSearchField', () => {
  it('offers countries, and says why, when Google refuses the lookup', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 403 }))
    const onSelect = vi.fn()
    render(<AreaSearchField chosen={[]} onSelect={onSelect} />)
    type('United Kingdom')
    const list = await screen.findByRole('listbox', { name: 'Suggested addresses' })
    expect(screen.getByText(HINT)).toBeTruthy()
    fireEvent.click(within(list).getByText('United Kingdom'))
    expect(onSelect).toHaveBeenCalledWith('United Kingdom')
  })

  it('shows Google’s places when the lookup works', async () => {
    const suggestions = [{ placePrediction: { placeId: 'p1', text: { text: 'Leeds, UK' } } }]
    vi.stubGlobal('fetch', async () => Response.json({ suggestions }))
    render(<AreaSearchField chosen={[]} onSelect={() => {}} />)
    type('Leeds')
    expect(await screen.findByText('Leeds, UK')).toBeTruthy()
    expect(screen.queryByText(HINT)).toBeNull()
  })
})
