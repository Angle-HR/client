// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { autocompleteAddresses, PlacesLookupError, resolveTypedAddress } from '../google-places'

import { fakeFetch, json } from './fake-fetch'

/** Google's answer when it refuses the key. */
const refused = () =>
  json(
    {
      error: {
        code: 403,
        message: 'The caller does not have permission',
        status: 'PERMISSION_DENIED',
      },
    },
    403,
  )

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', 'test-key')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('autocompleteAddresses', () => {
  it('maps Google suggestions to place ids and text', async () => {
    fakeFetch(() =>
      json({
        suggestions: [
          { placePrediction: { placeId: 'p1', text: { text: '1 Unity St, Bristol' } } },
        ],
      }),
    )
    await expect(autocompleteAddresses('unity', { regionCode: 'gb' })).resolves.toEqual([
      { place_id: 'p1', description: '1 Unity St, Bristol' },
    ])
  })

  it('is an empty list when Google finds nothing', async () => {
    fakeFetch(() => json({}))
    await expect(autocompleteAddresses('zzzz')).resolves.toEqual([])
  })

  it('throws when Google refuses, so a failure is not read as "no matches"', async () => {
    fakeFetch(refused)
    const lookup = autocompleteAddresses('unite', { regionCode: 'gb' })
    await expect(lookup).rejects.toBeInstanceOf(PlacesLookupError)
    await expect(lookup).rejects.toMatchObject({ status: 403 })
  })

  it('sends nothing without a key', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY', '')
    const calls = fakeFetch(refused)
    await expect(autocompleteAddresses('unite')).resolves.toEqual([])
    expect(calls).toHaveLength(0)
  })
})

describe('resolveTypedAddress', () => {
  it('is null when Google refuses, so a typed address can stand', async () => {
    fakeFetch(refused)
    await expect(resolveTypedAddress('1 Unity St, Bristol')).resolves.toBeNull()
  })
})
