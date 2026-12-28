import type { ApiKybAddress, ApiKybState, ApiKybSubmitBody } from './api-types'
import type { Country, ProductOnboardingStatusData } from '@/lib/types'

/**
 * Where the account's verification stands, as the dashboard shows it (Figma's
 * "Business Verification and reverification", 6039:71863).
 *
 * - `failed`: a red card in the sidebar says why, and opens the re-verification form.
 * - `inactive`: a dissolved, inactive or insolvent company. A hard block.
 * - `not-started`: nothing has been sent for checking. Not in Figma.
 */
type VerificationState = 'pending' | 'verified' | 'failed' | 'inactive' | 'not-started'

/** The state for the API's answer; without one (still loading, or not the owner) onboarding decides. */
function verificationState(kyb: ApiKybState | undefined, onboarded: boolean): VerificationState {
  if (!kyb) return onboarded ? 'verified' : 'pending'
  if (kyb.status === 'verified') return 'verified'
  // An individual is reviewed by hand, and Figma has no failed screen for one:
  // /dashboard/verification says it and offers a new review.
  if (kyb.kind === 'individual') return 'pending'
  if (kyb.status === 'failed') {
    return kyb.failure_reason === 'inactive_entity' ? 'inactive' : 'failed'
  }
  return kyb.status === 'not_started' ? 'not-started' : 'pending'
}

/**
 * How the form opens. Figma: "Try Again" starts from the company name alone
 * (6106:104715); "Update address" has everything but the address (6106:106461).
 * `start` is a first check, which has every sign-up answer. Not in Figma.
 */
type VerificationFormMode = 'try-again' | 'update-address' | 'start'

interface VerificationFailure {
  title: string
  body: string
  action: string
  mode: VerificationFormMode
}

const NUMBER_NOT_FOUND: VerificationFailure = {
  title: 'Registration number not found',
  body: 'Check for a typo or the wrong country selected',
  action: 'Try Again',
  mode: 'try-again',
}

/** The three red cards, word for word (6059:22420). */
const FAILURES: Record<string, VerificationFailure> = {
  name_mismatch: {
    title: 'Account Verification Failed',
    body: "Company name doesn't match registry record",
    action: 'Try Again',
    mode: 'try-again',
  },
  address_mismatch: {
    title: "Address doesn't match",
    body: "Registered business address doesn't match the registry record.",
    action: 'Update address',
    mode: 'update-address',
  },
  number_not_found: NUMBER_NOT_FOUND,
  // No card of its own in Figma: the number doesn't have the country's form,
  // which is what this card's text says to check.
  wrong_country: NUMBER_NOT_FOUND,
}

/** The card for a failure. A reason this version doesn't know gets the card that says to check the details. */
function verificationFailure(reason: string | undefined): VerificationFailure {
  return (reason && Object.hasOwn(FAILURES, reason) && FAILURES[reason]) || NUMBER_NOT_FOUND
}

const REGISTRATION_NUMBER_KEY = 'registration_number'

/** The ISO code behind a sign-up country: "flag-uk" is GB. Undefined for "European Union", which isn't one. */
function isoCountry(country: Pick<Country, 'icon_key'> | undefined): string | undefined {
  const code = country?.icon_key?.replace(/^flag-/, '').toUpperCase()
  if (!code || code === 'EU' || !/^[A-Z]{2}$/.test(code)) return undefined
  return code === 'UK' ? 'GB' : code
}

interface SignupDetails {
  legalName: string
  fullName: string
  /** ISO 3166-1 alpha-2, or empty. */
  country: string
  number: string
  address: ApiKybAddress
  /** The address on one line. */
  addressLine: string
}

/** What a business gave at sign-up, in the check's own terms. */
function signupDetails(
  status: ProductOnboardingStatusData | undefined,
  countries: readonly Country[] | undefined,
): SignupDetails {
  const business = status?.account_type === 'business' ? status : undefined
  const saved = business?.address
  const countryId = saved?.country_id || business?.profile?.country_id
  const address: ApiKybAddress = {
    line1: saved?.line_1,
    line2: saved?.line_2,
    city: saved?.city,
    region: saved?.state_or_county,
    post_code: saved?.post_code,
  }
  return {
    legalName: business?.profile?.legal_business_name ?? '',
    fullName: business?.profile?.legal_full_name ?? '',
    country: isoCountry(countries?.find((item) => item.id === countryId)) ?? '',
    number: saved?.identification?.[REGISTRATION_NUMBER_KEY] ?? '',
    address,
    addressLine: saved?.formatted_address?.trim() || addressLine(address),
  }
}

function addressLine(address: ApiKybAddress): string {
  return [address.line1, address.line2, address.city, address.region, address.post_code]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ')
}

/** Figma sets an address on two lines, breaking after the city (6106:109906). */
function onTwoLines(line: string): string {
  const parts = line.split(/,\s*/)
  return parts.length < 4 ? line : `${parts.slice(0, 2).join(', ')},\n${parts.slice(2).join(', ')}`
}

/** Whether two spellings are the same address: case, commas, spaces and a country at the end don't count. */
function sameAddress(typed: string, suggested: string): boolean {
  const flat = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  return flat(typed) !== '' && flat(suggested).startsWith(flat(typed))
}

/** The first check of a new company, from its sign-up answers. Null when one it needs is missing. */
function signupSubmission(
  status: ProductOnboardingStatusData | undefined,
  countries: readonly Country[] | undefined,
): ApiKybSubmitBody | null {
  const details = signupDetails(status, countries)
  if (!details.legalName || !details.country || !details.number || !details.addressLine) return null
  return {
    country_code: details.country,
    legal_name: details.legalName,
    registration_number: details.number,
    address: {
      ...details.address,
      // An address picked from the search can come without its parts.
      line1: details.address.line1 || details.addressLine,
      country: details.country,
    },
  }
}

export {
  addressLine,
  onTwoLines,
  sameAddress,
  signupDetails,
  signupSubmission,
  verificationFailure,
  verificationState,
}
export type { SignupDetails, VerificationFailure, VerificationFormMode, VerificationState }
