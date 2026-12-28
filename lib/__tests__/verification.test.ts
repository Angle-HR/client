import { describe, expect, it } from 'vitest'

import {
  onTwoLines,
  sameAddress,
  signupSubmission,
  verificationFailure,
  verificationState,
} from '../organization/verification'

import type { ProductOnboardingStatusData } from '../types'

const countries = [
  { id: 'uk', name: 'United Kingdom', slug: 'united-kingdom', region: 'uk', icon_key: 'flag-uk' },
  { id: 'eu', name: 'European Union', slug: 'european-union', region: 'eu', icon_key: 'flag-eu' },
]
const status = (country: string): ProductOnboardingStatusData => ({
  status: 'completed',
  account_type: 'business',
  profile: { account_type: 'business', legal_business_name: 'ANGLE', country_id: country },
  address: {
    country_id: country,
    entry_mode: 'search',
    formatted_address: '71-75 Shelton Street, London',
    identification: { registration_number: '12345678' },
  },
})

describe('verificationState', () => {
  it('never calls a failed check pending', () => {
    expect(verificationState({ status: 'failed', failure_reason: 'name_mismatch' }, true)).toBe(
      'failed',
    )
    expect(verificationState({ status: 'failed', failure_reason: 'inactive_entity' }, true)).toBe(
      'inactive',
    )
    expect(verificationState({ status: 'not_started' }, true)).toBe('not-started')
  })

  it('leaves an individual’s review as it was', () => {
    expect(verificationState({ kind: 'individual', status: 'failed' }, true)).toBe('pending')
  })

  it('goes by onboarding when the check can’t be read', () => {
    expect(verificationState(undefined, true)).toBe('verified')
    expect(verificationState(undefined, false)).toBe('pending')
  })
})

describe('verificationFailure', () => {
  it('has a card even for a reason it doesn’t know', () => {
    for (const reason of [undefined, 'something_new', 'toString', '__proto__']) {
      expect(verificationFailure(reason).title).toBe('Registration number not found')
    }
  })
})

describe('signupSubmission', () => {
  it('sends the sign-up answers with an ISO country', () => {
    expect(signupSubmission(status('uk'), countries)).toMatchObject({
      country_code: 'GB',
      legal_name: 'ANGLE',
      registration_number: '12345678',
      address: { line1: '71-75 Shelton Street, London', country: 'GB' },
    })
  })

  it('sends nothing when the country isn’t one, or an answer is missing', () => {
    expect(signupSubmission(status('eu'), countries)).toBeNull()
    expect(signupSubmission(undefined, countries)).toBeNull()
    expect(signupSubmission({ ...status('uk'), account_type: 'individual' }, countries)).toBeNull()
  })
})

describe('addresses', () => {
  it('breaks after the city, as drawn', () => {
    expect(onTwoLines('71-75 Shelton Street, London, England, WC2H 9JQ')).toBe(
      '71-75 Shelton Street, London,\nEngland, WC2H 9JQ',
    )
    expect(onTwoLines('5 New Road, Leeds')).toBe('5 New Road, Leeds')
  })

  it('ignores case, commas and a country at the end', () => {
    expect(sameAddress('5 new road leeds', '5 New Road, Leeds, UK')).toBe(true)
    expect(sameAddress('6 New Road, Leeds', '5 New Road, Leeds, UK')).toBe(false)
    expect(sameAddress('', '5 New Road')).toBe(false)
  })
})
