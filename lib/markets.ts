/**
 * The hiring catalog and a job's `markets` name a market with its own code (`UK`, `EU`), while the
 * applications and verification endpoints take ISO 3166 country codes. They differ for the UK, and the
 * EU is a market but no country.
 */
const ISO_BY_MARKET: Readonly<Record<string, string>> = { UK: 'GB' }

const MARKET_BY_ISO: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(ISO_BY_MARKET).map(([market, iso]) => [iso, market]),
)

/** The ISO country code for a market code. Codes that already match ISO come back unchanged. */
function toCountryCode(market: string): string {
  return ISO_BY_MARKET[market] ?? market
}

/** The countries of the EU market, as the API counts them. */
const EU_COUNTRIES =
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ')

/** The ISO countries that markets cover. */
function countriesIn(markets: readonly string[]): string[] {
  return [
    ...new Set(markets.flatMap((code) => (code === 'EU' ? EU_COUNTRIES : toCountryCode(code)))),
  ]
}

/** The market code for an ISO country code, the way the catalog and a job's markets spell it. */
function toMarketCode(country: string): string {
  return MARKET_BY_ISO[country] ?? country
}

/** The market that covers a country (ISO): the EU for its members, else the country's own. */
function marketOf(country: string): string {
  return EU_COUNTRIES.includes(country) ? 'EU' : toMarketCode(country)
}

/** A market's name, for a market the page has no catalog for. Falls back to the code. */
function marketName(market: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(toCountryCode(market)) ?? market
  } catch {
    return market
  }
}

export { countriesIn, marketName, marketOf, toCountryCode, toMarketCode }
