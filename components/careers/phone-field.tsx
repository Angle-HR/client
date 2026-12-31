'use client'

import { useEffect, useRef, useState, type ReactElement } from 'react'

import {
  CountryFlag,
  GroupInput,
  GroupInputField,
  GroupInputLeftFlag,
  ListItemSelected,
} from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import { CALLING, toE164 } from '@/lib/careers/phone'
import { marketName } from '@/lib/markets'

interface PhoneFieldProps {
  id: string
  /** Names the field for screen readers in the country list. */
  label: string
  /** The country picked at first, ISO 3166-1 alpha-2. One we have no code for falls back to the UK. */
  defaultCountry?: string
  value?: string
  /** The number with its country's code ("+447438518249"), or what was typed when it isn't one. */
  onChange?: (value: string) => void
  placeholder?: string
  invalid?: boolean
  required?: boolean
  /** `off` when it isn't the person's own number. */
  autoComplete?: string
  /** For a field with no label of its own. */
  'aria-label'?: string
  'aria-describedby'?: string
}

const FALLBACK_COUNTRY = 'GB'

const COUNTRIES = Object.entries(CALLING)
  .map(([code, { code: dial }]) => ({ code, dial: `+${dial}`, name: marketName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))

/**
 * A phone number: the country's flag, then the number without its code.
 * Figma: 5402:57594 (Text Group input, 32px, Left/Flag). Not in Figma: the
 * list the flag opens, drawn as the Floating Input with a search. A number
 * typed with its own "+" keeps it, whatever the flag.
 */
function PhoneField({
  id,
  label,
  defaultCountry,
  value = '',
  onChange,
  placeholder,
  invalid = false,
  required = false,
  autoComplete = 'tel-national',
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
}: PhoneFieldProps): ReactElement {
  const [text, setText] = useState(value)
  // The flag follows the candidate's country until they pick one here.
  const [picked, setPicked] = useState<string>()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const flag = useRef<HTMLButtonElement>(null)

  const country =
    picked ?? (defaultCountry && CALLING[defaultCountry] ? defaultCountry : FALLBACK_COUNTRY)

  // A number typed before the country is known is read again as that country's.
  const readAs = useRef(country)
  useEffect(() => {
    if (readAs.current === country) return
    readAs.current = country
    if (text.trim()) onChange?.(toE164(text, country))
  }, [country, text, onChange])

  function type(nextText: string): void {
    setText(nextText)
    onChange?.(nextText.trim() ? toE164(nextText, country) : '')
  }

  function close(): void {
    setOpen(false)
    setQuery('')
  }

  useDismiss(open, { inside: [root], onDismiss: close, returnFocus: () => flag.current })

  const term = query.trim().toLowerCase()
  const shown = COUNTRIES.filter(({ name, dial }) => `${name} ${dial}`.toLowerCase().includes(term))

  return (
    <div
      ref={root}
      className="relative"
      // Tabbing on to another control closes the list, as a click outside does.
      onBlur={(event) => {
        const next = event.relatedTarget
        if (next instanceof Node && !event.currentTarget.contains(next)) close()
      }}
    >
      <GroupInput id={id} size="md" required={required}>
        <GroupInputLeftFlag
          ref={flag}
          countryCode={country}
          countryName={marketName(country)}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
        />
        <GroupInputField
          type="tel"
          inputMode="tel"
          autoComplete={autoComplete}
          aria-label={ariaLabel}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          {...(onChange ? { value: text, onChange: (event) => type(event.target.value) } : {})}
        />
      </GroupInput>
      {open ? (
        <FloatingInput
          maxHeight={213}
          className="absolute top-full left-0 z-20 mt-[3px]"
          listProps={{ 'aria-label': `Country for ${label}` }}
          search={
            <FloatingInputSearch
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search for a country..."
              aria-label="Search for a country"
            />
          }
        >
          <FloatingInputSection>
            {shown.map(({ code, dial, name }) => (
              <ListItemSelected
                key={code}
                imageIcon
                icon={
                  <CountryFlag
                    code={code}
                    width={18}
                    height={12}
                    decorative
                    className="rounded-xs-2"
                  />
                }
                mainText={name}
                subText={dial}
                subTextAlignment="left"
                selected={code === country}
                onClick={() => {
                  setPicked(code)
                  close()
                  document.getElementById(id)?.focus({ preventScroll: true })
                }}
              />
            ))}
            {shown.length === 0 ? (
              <li
                role="presentation"
                className="px-[6px] py-[6px] text-body-xs leading-19_2 text-text-tertiary"
              >
                No matches. Type your number with its + code instead.
              </li>
            ) : null}
          </FloatingInputSection>
        </FloatingInput>
      ) : null}
    </div>
  )
}

export { PhoneField }
export type { PhoneFieldProps }
