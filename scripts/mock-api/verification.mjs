/**
 * The company check on the mock, following Angle-HR/server's internal/kyb:
 * what each status answers, what a submission needs, and when it is refused.
 *
 * Pick a state with PUT /__mock/verification {"state": "name_mismatch"} or
 * MOCK_VERIFICATION=name_mismatch. `more_info` is Figma's yellow bar, which the
 * real API can't ask for yet.
 *
 * What a submission comes to is decided by what is sent, for the UK, Czechia
 * and Finland, which the real server checks at once:
 *   number 00000000 → not found, 99999999 → inactive company,
 *   "mismatch" in the company name → name mismatch,
 *   "wrong" in the address → address mismatch,
 *   number 12345678 → waits for a person; anything else → verified.
 * Any other supported country waits for a person.
 */

const CHECKED_AT_ONCE = ['GB', 'CZ', 'FI']
const EMPLOYER_COUNTRIES =
  'GB AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ')
const FAILURES = [
  'name_mismatch',
  'address_mismatch',
  'number_not_found',
  'wrong_country',
  'inactive_entity',
]
const VERIFICATION_STATES = ['verified', 'pending', 'more_info', 'not_started', ...FAILURES]

/** The API's answer for a state; `base` is the seeded, verified company. */
function verificationFor(state, base) {
  if (state === 'verified') return base
  const { registry_name, registered_address, ...company } = base
  delete company.verified_at
  const failed = FAILURES.includes(state)
  const inactive = state === 'inactive_entity'
  const pending = state === 'pending' || state === 'more_info'
  return {
    ...company,
    status: failed ? 'failed' : pending ? 'pending' : 'not_started',
    display: inactive
      ? 'failed'
      : failed
        ? 'action_required'
        : pending
          ? 'pending_review'
          : 'not_started',
    can_publish: false,
    can_retry: failed && !inactive,
    light_retry: state === 'number_not_found' || state === 'name_mismatch',
    name_confirmable: state === 'name_mismatch',
    address_confirmable: state === 'address_mismatch',
    ...(failed ? { failure_reason: state } : {}),
    ...(state === 'name_mismatch' || state === 'address_mismatch'
      ? { registry_name, registered_address }
      : {}),
    ...(state === 'more_info' ? { more_info_requested: true } : {}),
  }
}

/** POST /organization/verification: either `{ refused: { status, code, message, details } }` or `{ state }`. */
function submitVerification(current, body) {
  if (current.status === 'failed' && current.failure_reason === 'inactive_entity') {
    return {
      refused: {
        status: 403,
        code: 'FORBIDDEN',
        message: 'this company is inactive; contact support',
      },
    }
  }
  if (current.status === 'pending' || current.status === 'verified') {
    return {
      refused: { status: 409, code: 'CONFLICT', message: `verification is ${current.status}` },
    }
  }
  const fields = []
  const country = body.country_code === 'UK' ? 'GB' : body.country_code
  if (!EMPLOYER_COUNTRIES.includes(country)) {
    fields.push({
      path: 'country_code',
      message:
        'OpenHR currently supports employers in the United Kingdom and the European Union only',
    })
  }
  const number = String(body.registration_number ?? '').replaceAll(' ', '')
  if (!number)
    fields.push({ path: 'registration_number', message: 'registration number is required' })
  if (!body.legal_name?.trim())
    fields.push({ path: 'legal_name', message: 'legal name is required' })
  if (fields.length) {
    return {
      refused: {
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Some fields are not valid.',
        details: { fields },
      },
    }
  }
  if (!CHECKED_AT_ONCE.includes(country)) return { state: 'pending' }
  if (country === 'GB' && !/^(\d{8}|[A-Z]{2}\d{6})$/i.test(number))
    return { state: 'wrong_country' }
  if (number === '00000000') return { state: 'number_not_found' }
  if (number === '99999999') return { state: 'inactive_entity' }
  if (/mismatch/i.test(body.legal_name)) return { state: 'name_mismatch' }
  if (/wrong/i.test(Object.values(body.address ?? {}).join(' '))) {
    return { state: 'address_mismatch' }
  }
  return { state: number === '12345678' ? 'pending' : 'verified' }
}

/** Google Places' autocomplete: one address matches, "nowhere" and "Koko" match nothing. */
function findPlaces(input = '') {
  return /shelton|71/i.test(input) && !/koko|nowhere/i.test(input)
    ? {
        suggestions: [
          {
            placePrediction: {
              placeId: 'mock-shelton',
              text: { text: '71-75 Shelton Street, London, England, WC2H 9JQ' },
            },
          },
        ],
      }
    : {}
}

/** Google Places' details for that address. */
const placeDetails = {
  id: 'mock-shelton',
  formattedAddress: '71-75 Shelton Street, London, England, WC2H 9JQ',
  addressComponents: [
    { longText: '71-75', types: ['street_number'] },
    { longText: 'Shelton Street', types: ['route'] },
    { longText: 'London', types: ['postal_town'] },
    { longText: 'England', types: ['administrative_area_level_1'] },
    { longText: 'WC2H 9JQ', types: ['postal_code'] },
  ],
}

export { findPlaces, placeDetails, submitVerification, VERIFICATION_STATES, verificationFor }
