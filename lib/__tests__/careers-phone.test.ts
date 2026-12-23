import { describe, expect, it } from 'vitest'

import { toApplicationBody } from '@/lib/careers/api'
import { toE164 } from '@/lib/careers/phone'

import type { FormQuestion } from '@/lib/jobs/application-form'

// The rule the server applies to a phone answer (Angle-HR/server, formschema validE164).
const ACCEPTED = /^\+[1-9]\d{6,14}$/

describe('phone numbers typed the way people type them in the launch markets', () => {
  it.each([
    ['NG', '0803 123 4567', '+2348031234567'],
    ['NG', '803 123 4567', '+2348031234567'],
    ['NG', '+234 803 123 4567', '+2348031234567'],
    ['NG', '+234 (0)803 123 4567', '+2348031234567'],
    ['NG', '+234 0803 123 4567', '+2348031234567'],
    ['NG', '234 803 123 4567', '+2348031234567'],
    ['NG', '2340803 123 4567', '+2348031234567'],
    ['NG', '0201 234 5678', '+2342012345678'],
    ['KE', '0712 345 678', '+254712345678'],
    ['KE', '0110 345 678', '+254110345678'],
    ['KE', '712345678', '+254712345678'],
    ['KE', '+254 (0)712 345 678', '+254712345678'],
    ['KE', '254712345678', '+254712345678'],
    ['KE', '254 0712 345 678', '+254712345678'],
    ['KE', '020 201 2345', '+254202012345'],
    ['KE', '041 222 3344', '+254412223344'],
    ['KE', '051 12345', '+2545112345'],
    ['KE', '254 51 12345', '+2545112345'],
    ['ZA', '082 123 4567', '+27821234567'],
    ['ZA', '82 123 4567', '+27821234567'],
    ['ZA', '+27 (0)82 123 4567', '+27821234567'],
    ['ZA', '0027 82 123 4567', '+27821234567'],
    ['ZA', '27821234567', '+27821234567'],
    ['ZA', '(011) 234-5678', '+27112345678'],
    ['GB', '07700 900123', '+447700900123'],
    ['GB', '+44 (0)20 7946 0123', '+442079460123'],
  ])('%s: %s', (country, typed, expected) => {
    expect(expected).toMatch(ACCEPTED)
    expect(toE164(typed, country)).toBe(expected)
  })

  // A number the employer can't ring is worse than one the candidate is asked to correct.
  it.each([
    ['NG', '0803 123 456'],
    ['NG', '0803 123 45678'],
    ['KE', '0712 345 6789'],
    ['KE', '254 712 345 6789'],
    ['ZA', '082 123 456'],
    ['ZA', '0803 123 4567'],
  ])('%s: %s has the wrong number of digits, so the server refuses it', (country, typed) => {
    expect(toE164(typed, country)).not.toMatch(ACCEPTED)
  })

  it('a number with its own country code is kept, wherever the candidate lives', () => {
    for (const country of ['NG', 'KE', 'ZA'])
      expect(toE164('+44 7700 900123', country)).toBe('+447700900123')
  })

  it.each([
    ['the country they picked', { country: 'NG', markets: ['UK', 'NG'] }],
    ['the only market of the job', { markets: ['NG'] }],
  ])('the application takes the rule from %s', (_, where) => {
    const body = toApplicationBody({
      questions: [{ key: 'phone', id: 'q1', type: 'phone_number' } as FormQuestion],
      answers: { phone: '0803 123 4567' },
      uploads: {},
      privacyAcknowledged: true,
      consent: false,
      ...where,
    })
    expect(body.answers).toEqual({ q1: '+2348031234567' })
    expect(body.candidate_country).toBe('NG')
  })
})
