import type { ProductAddressSuggestion } from './types'

/**
 * Address lookup through the Google Places API (New) — `places:autocomplete`
 * for suggestions and `places/{id}` for the structured address behind one.
 *
 * Everything Google-shaped stops here. Callers get `ProductAddressSuggestion`,
 * the same shape the backend search returned, so the search field, the
 * suggestion list and the verification modal did not have to change.
 *
 * The key is a browser key and ships in the bundle, so it must be restricted by
 * HTTP referrer and to the Places API in the Google Cloud console.
 */

// Only the local mock API sets the variable (scripts/mock-api/dev.mjs).
const PLACES_API = process.env.NEXT_PUBLIC_GOOGLE_PLACES_URL ?? 'https://places.googleapis.com/v1'
const AUTOCOMPLETE_URL = `${PLACES_API}/places:autocomplete`
const DETAILS_URL = `${PLACES_API}/places`

/** Only what we map below, so Google bills for the smallest useful response. */
const DETAILS_FIELD_MASK = 'id,formattedAddress,addressComponents'

function apiKey(): string | undefined {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
}

/** False when no key is configured — callers degrade instead of failing. */
function isGooglePlacesConfigured(): boolean {
  return Boolean(apiKey())
}

/**
 * Groups the keystrokes of one lookup with the details call that follows it, so
 * Google bills the pair as a single session rather than per request. Rotate it
 * once an address has been resolved.
 */
function createSessionToken(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

interface GoogleAutocompleteResponse {
  suggestions?: {
    placePrediction?: {
      placeId?: string
      text?: { text?: string }
      structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } }
    }
  }[]
}

interface GoogleAddressComponent {
  longText?: string
  shortText?: string
  types?: string[]
}

interface GooglePlaceDetails {
  id?: string
  formattedAddress?: string
  addressComponents?: GoogleAddressComponent[]
}

function componentText(
  components: GoogleAddressComponent[],
  type: string,
  form: 'longText' | 'shortText' = 'longText',
): string | undefined {
  return components.find((component) => component.types?.includes(type))?.[form]
}

/**
 * Google returns a flat list of typed components; this picks the ones our
 * address form has fields for. `postal_town` is the UK's answer to `locality`,
 * and administrative levels vary by country, hence the fallbacks.
 */
function toAddressParts(details: GooglePlaceDetails): Omit<ProductAddressSuggestion, 'place_id'> {
  const components = details.addressComponents ?? []
  const streetNumber = componentText(components, 'street_number')
  const route = componentText(components, 'route')

  return {
    description: details.formattedAddress ?? '',
    formatted_address: details.formattedAddress ?? '',
    line_1: [streetNumber, route].filter(Boolean).join(' ') || undefined,
    line_2: componentText(components, 'subpremise') ?? componentText(components, 'premise'),
    city:
      componentText(components, 'postal_town') ??
      componentText(components, 'locality') ??
      componentText(components, 'administrative_area_level_2'),
    state_or_county:
      componentText(components, 'administrative_area_level_1') ??
      componentText(components, 'administrative_area_level_2'),
    post_code: componentText(components, 'postal_code'),
  }
}

/**
 * Google answered a lookup with an error rather than results: a refused key, a
 * spent quota, an outage. Thrown so a failure isn't shown as "no matches".
 */
class PlacesLookupError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`Google Places answered ${status}`)
    this.name = 'PlacesLookupError'
    this.status = status
  }
}

interface AutocompleteOptions {
  /** ISO-3166-1 alpha-2, e.g. `gb`. Confines results to the business's country. */
  regionCode?: string
  sessionToken?: string
  signal?: AbortSignal
  /** Only cities, regions and countries — no streets, airports or businesses. */
  regionsOnly?: boolean
}

/**
 * Suggestions for a partial address. Returns `place_id` and the display text
 * only; the structured address needs `fetchPlaceAddress`, which is the call
 * Google charges for. Throws `PlacesLookupError` when Google answers with an
 * error, so callers can tell that apart from an empty list.
 */
async function autocompleteAddresses(
  input: string,
  { regionCode, sessionToken, signal, regionsOnly }: AutocompleteOptions = {},
): Promise<ProductAddressSuggestion[]> {
  const key = apiKey()
  if (!key || !input.trim()) return []

  const response = await fetch(AUTOCOMPLETE_URL, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
    },
    body: JSON.stringify({
      input,
      ...(sessionToken ? { sessionToken } : {}),
      ...(regionCode ? { includedRegionCodes: [regionCode.toLowerCase()] } : {}),
      ...(regionsOnly ? { includedPrimaryTypes: ['(regions)'] } : {}),
    }),
  })

  if (!response.ok) throw new PlacesLookupError(response.status)

  const data = (await response.json()) as GoogleAutocompleteResponse
  return (data.suggestions ?? [])
    .map((suggestion) => suggestion.placePrediction)
    .filter((prediction): prediction is NonNullable<typeof prediction> =>
      Boolean(prediction?.placeId),
    )
    .map((prediction) => ({
      place_id: prediction.placeId as string,
      description:
        prediction.text?.text ??
        [
          prediction.structuredFormat?.mainText?.text,
          prediction.structuredFormat?.secondaryText?.text,
        ]
          .filter(Boolean)
          .join(', '),
    }))
}

/** The structured address behind a suggestion the person picked. */
async function fetchPlaceAddress(
  placeId: string,
  sessionToken?: string,
): Promise<ProductAddressSuggestion | null> {
  const key = apiKey()
  if (!key) return null

  const url = new URL(`${DETAILS_URL}/${placeId}`, globalThis.location?.href)
  if (sessionToken) url.searchParams.set('sessionToken', sessionToken)

  const response = await fetch(url, {
    headers: {
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': DETAILS_FIELD_MASK,
    },
  })

  if (!response.ok) return null

  const details = (await response.json()) as GooglePlaceDetails
  return { place_id: placeId, ...toAddressParts(details) }
}

/**
 * Looks up a whole address the person typed themselves and returns Google's
 * best match, or null when it recognises nothing or Google answers with an
 * error. Used to check the manual form so the same "you entered / suggested"
 * choice can be offered.
 */
async function resolveTypedAddress(
  input: string,
  options: AutocompleteOptions = {},
): Promise<ProductAddressSuggestion | null> {
  let suggestions: ProductAddressSuggestion[]
  try {
    suggestions = await autocompleteAddresses(input, options)
  } catch (error) {
    // Google couldn't check it, which counts as no match: the caller then lets
    // a manually typed address stand as typed.
    if (error instanceof PlacesLookupError) return null
    throw error
  }
  const [best] = suggestions
  if (!best) return null
  return fetchPlaceAddress(best.place_id, options.sessionToken)
}

export {
  autocompleteAddresses,
  createSessionToken,
  fetchPlaceAddress,
  isGooglePlacesConfigured,
  PlacesLookupError,
  resolveTypedAddress,
}
