import { flagCodeFor } from '@/lib/jobs/areas'
import { useCountries, useHiringMe, useOnboardingStatus } from '@/lib/queries'

import type { ProductOnboardingStatusData } from '@/lib/types'

/** The address given at sign-up on one line, ending with its country. Empty when there is none. */
function signupAddress(
  status: ProductOnboardingStatusData | undefined,
  countries: readonly { id: string; name: string }[] | undefined,
): string {
  // An individual's address is where they live, so it is never offered as the company's.
  const saved = status?.account_type === 'business' ? status.address : undefined
  if (!saved) return ''
  const line =
    saved.formatted_address?.trim() ||
    [saved.line_1, saved.line_2, saved.city, saved.state_or_county, saved.post_code]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(', ')
  const country = countries?.find((item) => item.id === saved.country_id)?.name
  return line && country && !flagCodeFor(line) ? `${line}, ${country}` : line
}

/**
 * The company's address, for "Same as company address". `undefined` while it
 * loads; empty when there is none.
 *
 * The hiring API reads it from a field that only the old one-step sign-up
 * filled in, so for a company that signed up since it is always empty. Their
 * address is in the sign-up answers instead, which the API gives only to the
 * person who signed up: anyone else on the team still gets none.
 */
function useCompanyAddress(): string | undefined {
  const me = useHiringMe()
  const registered = me.data?.company_address?.trim()
  const missing = me.isSuccess && !registered
  const status = useOnboardingStatus(missing)
  const countries = useCountries(missing)
  if (registered) return registered
  if (!missing || status.isPending || countries.isPending) return undefined
  return signupAddress(status.data, countries.data)
}

export { signupAddress, useCompanyAddress }
