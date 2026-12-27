// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { signupAddress } from '../use-company-address'

import type { ProductOnboardingStatusData } from '../types'

const COUNTRIES = [{ id: 'c-uk', name: 'United Kingdom' }]
const status = (
  address: Partial<ProductOnboardingStatusData['address']>,
  account_type: 'business' | 'individual' = 'business',
) =>
  ({
    status: 'completed',
    account_type,
    address: { country_id: 'c-uk', entry_mode: 'search', ...address },
  }) as ProductOnboardingStatusData

describe('signupAddress', () => {
  it('keeps a full address that already names its country', () => {
    const formatted_address = '1 High St, London EC1A 1AA, UK'
    expect(signupAddress(status({ formatted_address }), COUNTRIES)).toBe(formatted_address)
  })

  it('joins an address typed line by line, and adds the country', () => {
    const typed = { line_1: '1 High St', line_2: ' ', city: 'London', post_code: 'EC1A 1AA' }
    expect(signupAddress(status(typed), COUNTRIES)).toBe(
      '1 High St, London, EC1A 1AA, United Kingdom',
    )
  })

  it('never offers an individual’s address, and has none without one', () => {
    expect(signupAddress(status({ line_1: '1 Home Rd' }, 'individual'), COUNTRIES)).toBe('')
    expect(signupAddress(status({}), COUNTRIES)).toBe('')
    expect(signupAddress(undefined, undefined)).toBe('')
  })
})
