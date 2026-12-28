import { useCallback, useRef } from 'react'

import {
  autocompleteAddresses,
  createSessionToken,
  fetchPlaceAddress,
  isGooglePlacesConfigured,
} from '@/lib/google-places'

import type { ApiKybAddress } from '@/lib/organization/api-types'
import type { ProductAddressSuggestion } from '@/lib/types'

interface FoundAddress {
  line: string
  address: ApiKybAddress
}

/**
 * How a typed address did: Google's match for it, no match, or `unchecked`
 * when Google couldn't be asked (no key, refused, offline). An unchecked
 * address is never held against the person: the registry check still follows.
 */
type AddressCheck = { result: 'found'; match: FoundAddress } | { result: 'none' | 'unchecked' }

function toFound(place: ProductAddressSuggestion): FoundAddress {
  return {
    line: place.formatted_address || place.description || '',
    address: {
      line1: place.line_1,
      line2: place.line_2,
      city: place.city,
      region: place.state_or_county,
      post_code: place.post_code,
    },
  }
}

/** Google's address search and check for the re-verification form, kept to one country. */
function useAddressLookup(country: string) {
  // One token covers the typing and the details call that ends it, which Google bills together.
  const session = useRef('')
  const regionCode = country.toLowerCase() || undefined

  const search = useCallback(
    (query: string) => {
      session.current ||= createSessionToken()
      return autocompleteAddresses(query, { regionCode, sessionToken: session.current })
    },
    [regionCode],
  )

  const details = useCallback(async (placeId: string): Promise<FoundAddress | null> => {
    const place = await fetchPlaceAddress(placeId, session.current || undefined)
    session.current = ''
    return place ? toFound(place) : null
  }, [])

  const check = useCallback(
    async (typed: string): Promise<AddressCheck> => {
      if (!isGooglePlacesConfigured()) return { result: 'unchecked' }
      try {
        const [best] = await search(typed)
        if (!best) return { result: 'none' }
        const match = await details(best.place_id)
        return match ? { result: 'found', match } : { result: 'unchecked' }
      } catch {
        return { result: 'unchecked' }
      }
    },
    [search, details],
  )

  return { search, details, check }
}

export { useAddressLookup }
export type { AddressCheck, FoundAddress }
