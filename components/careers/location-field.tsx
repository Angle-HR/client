'use client'

import { useEffect, useId, useRef, useState, type ReactElement } from 'react'

import { Input, ListItemDefault } from '@/components/ui'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import { autocompleteAddresses, isGooglePlacesConfigured } from '@/lib/google-places'
import { countriesMatching } from '@/lib/jobs/areas'
import { AREA_OPTIONS } from '@/lib/jobs/draft'

/** Long enough that a first keystroke doesn't fire a lookup on its own. */
const MIN_QUERY_LENGTH = 2
const DEBOUNCE_MS = 250
const MAX_SUGGESTIONS = 6

/**
 * Not in Figma: cities a candidate is likely to type, for when there is no
 * Google key (a fresh checkout, tests) or Google can't be reached. Countries
 * come from the browser's own list.
 */
const CITIES = [
  ...AREA_OPTIONS.map((option) => option.value).filter((place) => place.includes(',')),
  'Manchester, United Kingdom',
  'Birmingham, United Kingdom',
  'Edinburgh, United Kingdom',
  'Glasgow, United Kingdom',
  'Bristol, United Kingdom',
  'Leeds, United Kingdom',
  'Dublin, Ireland',
  'Paris, France',
  'Berlin, Germany',
  'Amsterdam, Netherlands',
  'Madrid, Spain',
  'Lisbon, Portugal',
  'New York, United States',
  'San Francisco, United States',
  'Toronto, Canada',
  'Abuja, Nigeria',
  'Accra, Ghana',
  'Nairobi, Kenya',
  'Cape Town, South Africa',
  'Johannesburg, South Africa',
  'Dubai, United Arab Emirates',
  'Singapore, Singapore',
  'Sydney, Australia',
]

async function searchLocations(query: string, signal: AbortSignal): Promise<string[]> {
  if (isGooglePlacesConfigured()) {
    try {
      const found = await autocompleteAddresses(query, { signal, regionsOnly: true })
      const places = found.map((place) => place.description).filter(Boolean)
      // Google had nothing (or a key without Places): the built-in places answer.
      if (places.length > 0) return places
    } catch (error) {
      if (signal.aborted) throw error
      // Google refused or can't be reached: the built-in places answer.
    }
  }
  const term = query.toLowerCase()
  const cities = [...new Set(CITIES)].filter((place) => place.toLowerCase().includes(term))
  // Those that start with what was typed come first.
  cities.sort(
    (a, b) => Number(!a.toLowerCase().startsWith(term)) - Number(!b.toLowerCase().startsWith(term)),
  )
  // Countries only where a word starts with what was typed ("lon" isn't Miquelon).
  const wordStart = new RegExp(`(^|[\\s(-])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i')
  return [...cities, ...countriesMatching(query).filter((country) => wordStart.test(country))]
}

interface LocationFieldProps {
  id: string
  value: string
  onChange?: (value: string) => void
  placeholder?: string
  invalid?: boolean
  required?: boolean
  describedBy?: string
}

/**
 * The application form's Location (the user's call, 29 Dec): a text field
 * that suggests places as the candidate types. They can pick one or keep what
 * they typed. ↑ and ↓ move through the suggestions, Enter picks, Escape closes.
 */
function LocationField({
  id,
  value,
  onChange,
  placeholder,
  invalid = false,
  required = false,
  describedBy,
}: LocationFieldProps): ReactElement {
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState<string[]>([])
  const [active, setActive] = useState(-1)

  useEffect(() => {
    const term = value.trim()
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      if (term.length < MIN_QUERY_LENGTH) {
        setResults([])
        return
      }
      try {
        const found = await searchLocations(term, controller.signal)
        if (controller.signal.aborted) return
        setResults(found.filter((place) => place !== term).slice(0, MAX_SUGGESTIONS))
        setActive(-1)
      } catch {
        // Aborted by the next keystroke.
      }
    }, DEBOUNCE_MS)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [value])

  useDismiss(open, { inside: [rootRef], onDismiss: () => setOpen(false) })

  const showing = open && results.length > 0

  function pick(place: string) {
    onChange?.(place)
    setResults([])
    setOpen(false)
  }

  return (
    <div ref={rootRef} className="relative">
      <Input
        id={id}
        size="md"
        type="text"
        role="combobox"
        autoComplete="address-level2"
        aria-autocomplete="list"
        aria-expanded={showing}
        aria-controls={showing ? listId : undefined}
        aria-activedescendant={showing && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        placeholder={placeholder}
        value={value}
        readOnly={!onChange}
        onChange={(event) => {
          onChange?.(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (!showing) return
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            const step = event.key === 'ArrowDown' ? 1 : -1
            setActive((index) => (index + step + results.length) % results.length)
          } else if (event.key === 'Enter' && active >= 0) {
            event.preventDefault()
            const place = results[active]
            if (place) pick(place)
          }
        }}
      />
      {showing ? (
        // The app's floating list: 4px under the field, as wide as it.
        <div
          id={listId}
          role="listbox"
          aria-label="Suggested locations"
          className="absolute top-full right-0 left-0 z-20 mt-[4px] flex flex-col gap-[2px] rounded-lg-12 bg-bg-light p-[4px] shadow-slots-small outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
        >
          {results.map((place, index) => (
            <ListItemDefault
              key={place}
              id={`${listId}-${index}`}
              mainText={place}
              state={index === active ? 'hover' : undefined}
              selected={index === active}
              onPointerEnter={() => setActive(index)}
              // Before the field's blur, so the pick isn't lost.
              onClick={() => pick(place)}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export { LocationField }
export type { LocationFieldProps }
