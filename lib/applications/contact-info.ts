import { isValidEmail, isValidPhone } from '@/lib/careers/application'

import type { ApiContactInfo } from './api-types'

/** What the team can add to a candidate's contact details, in the menu's order. */
const CONTACT_KINDS = ['phone', 'email', 'website', 'linkedin', 'x', 'github'] as const
type ContactKind = (typeof CONTACT_KINDS)[number]

/** A detail someone on the team added, next to what the candidate gave. */
interface ContactInfo {
  id: string
  kind: ContactKind
  value: string
}

interface ContactKindText {
  /** The menu's row, and the field's name. */
  label: string
  /** Within a sentence: "Edit phone number". */
  noun: string
  icon: string
  placeholder: string
  error: string
}

const CONTACT_TEXT: Record<ContactKind, ContactKindText> = {
  phone: {
    label: 'Phone number',
    noun: 'phone number',
    icon: 'phone-solid',
    placeholder: 'Phone number',
    error: 'Enter a full phone number.',
  },
  email: {
    label: 'Email address',
    noun: 'email address',
    icon: 'envelope-solid',
    placeholder: 'name@example.com',
    error: 'Enter a full email address, like name@example.com.',
  },
  website: {
    label: 'Website',
    noun: 'website',
    icon: 'globe-alt-solid',
    placeholder: 'www.example.com',
    error: 'Enter a full web address, like www.example.com.',
  },
  linkedin: {
    label: 'LinkedIn',
    noun: 'LinkedIn',
    icon: 'linkedln',
    placeholder: 'linkedin.com/in/name',
    error: 'Enter a LinkedIn link or username.',
  },
  x: {
    label: 'X',
    noun: 'X',
    icon: 'twitter',
    placeholder: 'x.com/name',
    error: 'Enter an X link or username.',
  },
  github: {
    label: 'GitHub',
    noun: 'GitHub',
    icon: 'github',
    placeholder: 'github.com/name',
    error: 'Enter a GitHub link or username.',
  },
}

const PROFILES = {
  linkedin: { hosts: ['linkedin.com'], base: 'https://www.linkedin.com/in/' },
  x: { hosts: ['x.com', 'twitter.com'], base: 'https://x.com/' },
  github: { hosts: ['github.com'], base: 'https://github.com/' },
} as const
type ProfileKind = keyof typeof PROFILES

function isProfile(kind: ContactKind): kind is ProfileKind {
  return kind in PROFILES
}

/** A web address as a full http(s) link, or null when it isn't one. */
function toWebAddress(typed: string): URL | null {
  if (/\s/.test(typed)) return null
  // Any other scheme ("javascript:") is refused rather than given https://.
  if (/^[a-z][a-z\d+.-]*:/i.test(typed) && !/^https?:\/\//i.test(typed)) return null
  try {
    const url = new URL(/^https?:\/\//i.test(typed) ? typed : `https://${typed}`)
    const named = /^([a-z\d-]+\.)+[a-z][a-z\d-]+$/i.test(url.hostname)
    return named && !url.username && !url.password ? url : null
  } catch {
    return null
  }
}

function profileOf(url: URL): ProfileKind | null {
  const kinds = Object.keys(PROFILES) as ProfileKind[]
  return (
    kinds.find((kind) =>
      PROFILES[kind].hosts.some(
        (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
      ),
    ) ?? null
  )
}

/**
 * What was typed, ready to save, or null when it isn't one of those. A username
 * makes a profile's link, and a profile's link put under Website is that profile.
 */
function readContact(kind: ContactKind, typed: string): Omit<ContactInfo, 'id'> | null {
  const value = typed.trim()
  if (kind === 'phone') return isValidPhone(value) ? { kind, value } : null
  if (kind === 'email') return isValidEmail(value) ? { kind, value } : null
  if (isProfile(kind) && /^@?[\w-]+$/.test(value)) {
    return { kind, value: PROFILES[kind].base + value.replace(/^@/, '') }
  }
  const url = toWebAddress(value)
  if (!url) return null
  const profile = profileOf(url)
  const hasPath = url.pathname.length > 1
  if (kind === 'website') return { kind: profile && hasPath ? profile : kind, value: url.href }
  return profile === kind && hasPath ? { kind, value: url.href } : null
}

/** The same for two ways of writing one address, link or number. */
function contactKey(value: string): string {
  const plain = value.trim().toLowerCase()
  if (/^[+\d\s().-]+$/.test(plain)) return plain.replace(/[^\d+]/g, '')
  return plain
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/$/, '')
}

/** What the server keeps, or null when it has nowhere to keep any (see ApiApplicationDetail). */
function toContactInfo(rows: ApiContactInfo[] | undefined): ContactInfo[] | null {
  if (!rows) return null
  return rows.flatMap(({ id, type, value }) => {
    const kind = CONTACT_KINDS.find((known) => known === type)
    return id && kind && value ? [{ id, kind, value }] : []
  })
}

export { CONTACT_KINDS, CONTACT_TEXT, contactKey, isProfile, readContact, toContactInfo }
export type { ContactInfo, ContactKind, ProfileKind }
