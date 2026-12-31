import { describe, expect, it } from 'vitest'

import { contactKey, readContact, toContactInfo } from '@/lib/applications/contact-info'

describe('readContact', () => {
  it.each([
    ['phone', '+447700900123', 'phone', '+447700900123'],
    ['email', ' ada@example.test ', 'email', 'ada@example.test'],
    ['website', 'www.example.com', 'website', 'https://www.example.com/'],
    ['linkedin', 'ada-lovelace', 'linkedin', 'https://www.linkedin.com/in/ada-lovelace'],
    ['linkedin', 'uk.linkedin.com/in/ada', 'linkedin', 'https://uk.linkedin.com/in/ada'],
    ['x', '@ada', 'x', 'https://x.com/ada'],
    ['x', 'https://twitter.com/ada', 'x', 'https://twitter.com/ada'],
    ['github', 'github.com/ada', 'github', 'https://github.com/ada'],
    // A profile put under Website is that profile.
    ['website', 'github.com/ada', 'github', 'https://github.com/ada'],
  ] as const)('%s: %s', (kind, typed, savedAs, value) => {
    expect(readContact(kind, typed)).toEqual({ kind: savedAs, value })
  })

  it.each([
    ['phone', '12'],
    ['email', 'ada@'],
    ['website', ''],
    ['website', 'portfolio'],
    ['website', 'javascript:alert(1)'],
    ['website', 'https://me:pw@example.com'],
    ['linkedin', 'example.com/in/ada'],
    ['linkedin', 'notlinkedin.com/in/ada'],
    ['github', 'github.com'],
  ] as const)('refuses %s: %s', (kind, typed) => {
    expect(readContact(kind, typed)).toBeNull()
  })
})

describe('contactKey', () => {
  it('is the same for two ways of writing one thing', () => {
    expect(contactKey('+44 7700 900-123')).toBe(contactKey('+447700900123'))
    expect(contactKey('https://www.Example.com/')).toBe(contactKey('example.com'))
  })
})

describe('toContactInfo', () => {
  it('is null when the server has nowhere to keep any, and drops what it can’t read', () => {
    expect(toContactInfo(undefined)).toBeNull()
    expect(toContactInfo([{ id: '1', type: 'fax', value: '2' }, { type: 'phone' }])).toEqual([])
  })
})
