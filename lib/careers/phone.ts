/**
 * Phone answers in E.164 ("+447700900123"), the form the applications API
 * takes. People type national numbers ("07700 900123"), international ones
 * with the trunk digit kept ("+44 (0)7700 900123", "+44 07700…") or the
 * international prefix ("0044…"). With the candidate's country, all of those
 * resolve to the same number.
 *
 * Calling code and trunk prefix (the digit dropped after the country code)
 * per ISO country, for the launch markets, Ireland, North America and the EU's
 * larger markets. Italy keeps its leading 0, so it has no trunk prefix.
 *
 * `length` is the fewest and most digits after the calling code (from
 * libphonenumber). It only judges numbers typed without "+" or "00": it shows
 * that "254712345678" holds its code already, and leaves one that is too short
 * or too long for the server to refuse.
 */
interface Calling {
  code: string
  trunk?: string
  length?: readonly [min: number, max: number]
}

const CALLING: Readonly<Record<string, Calling>> = {
  GB: { code: '44', trunk: '0' },
  NG: { code: '234', trunk: '0', length: [10, 10] },
  KE: { code: '254', trunk: '0', length: [7, 9] },
  ZA: { code: '27', trunk: '0', length: [9, 9] },
  IE: { code: '353', trunk: '0' },
  US: { code: '1', trunk: '1' },
  CA: { code: '1', trunk: '1' },
  DE: { code: '49', trunk: '0' },
  FR: { code: '33', trunk: '0' },
  NL: { code: '31', trunk: '0' },
  BE: { code: '32', trunk: '0' },
  AT: { code: '43', trunk: '0' },
  SE: { code: '46', trunk: '0' },
  FI: { code: '358', trunk: '0' },
  ES: { code: '34' },
  PT: { code: '351' },
  DK: { code: '45' },
  PL: { code: '48' },
  IT: { code: '39' },
}

/** Calling codes whose trunk 0 is often typed after them ("+44 (0)20…"). */
const TRUNK_AFTER_CODE = new Set(
  Object.values(CALLING)
    .filter((entry) => entry.trunk === '0')
    .map((entry) => entry.code),
)

const FORMATTING = /[\s().-]/g

/**
 * A typed phone number as E.164 where it can be worked out, else with only the
 * formatting removed (the server then decides). `country` is the candidate's
 * ISO country, used for a number typed without its country code.
 */
function toE164(typed: string, country?: string): string {
  const stripped = typed.trim().replace(FORMATTING, '')
  const international = /^(\+|00)/.test(stripped)
  // Anything but digits after the prefix (an extension, a letter): leave it to the server.
  const digits = stripped.replace(/^(\+|00)/, '')
  if (!/^\d+$/.test(digits)) return stripped

  if (international) {
    // "+44 (0)20…" and "+44 020…" both mean +4420…: in these countries no
    // number starts with 0 after the country code, so every 0 there is a trunk.
    for (const code of TRUNK_AFTER_CODE) {
      if (digits.startsWith(`${code}0`))
        return `+${code}${digits.slice(code.length).replace(/^0+/, '')}`
    }
    return `+${digits}`
  }

  const calling = country ? CALLING[country] : undefined
  if (!calling) return stripped
  const national =
    calling.trunk && digits.startsWith(calling.trunk) ? digits.slice(calling.trunk.length) : digits
  if (!calling.length) return `+${calling.code}${national}`

  const [min, max] = calling.length
  const fits = (number: string) => number.length >= min && number.length <= max
  if (fits(national)) return `+${calling.code}${national}`
  // The code typed without its "+": "254712345678", "254 0712 345 678".
  const afterCode = digits.startsWith(calling.code)
    ? digits.slice(calling.code.length).replace(/^0+/, '')
    : ''
  return fits(afterCode) ? `+${calling.code}${afterCode}` : stripped
}

export { CALLING, toE164 }
