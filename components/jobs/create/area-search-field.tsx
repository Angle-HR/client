'use client'

import { useEffect, useId, useRef, useState } from 'react'

import { HelperText, ListItemLocation, SelectionField } from '@/components/ui'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import { autocompleteAddresses, isGooglePlacesConfigured } from '@/lib/google-places'
import { countriesMatching } from '@/lib/jobs/areas'
import { AREA_OPTIONS } from '@/lib/jobs/draft'

/** Long enough that a first keystroke doesn't fire a lookup on its own. */
const MIN_QUERY_LENGTH = 2
const DEBOUNCE_MS = 300

/** Google refused the lookup or couldn't be reached. Not in Figma. */
const LOOKUP_FAILED_HINT =
  'City suggestions aren’t loading right now. You can still pick a country.'

interface AreaSearchFieldProps {
  /** Places already chosen, which are left out of the suggestions. */
  chosen: string[]
  onSelect: (place: string) => void
  /** While "Same as company address" is ticked: the address is the place. */
  disabled?: boolean
}

/** Without a Google key (tests, a fresh checkout) the built-in list answers. */
async function searchPlaces(query: string, signal: AbortSignal): Promise<string[]> {
  if (isGooglePlacesConfigured()) {
    const suggestions = await autocompleteAddresses(query, { signal, regionsOnly: true })
    return suggestions.map((suggestion) => suggestion.description).filter(Boolean)
  }
  const term = query.toLowerCase()
  return AREA_OPTIONS.filter((option) => option.label.toLowerCase().includes(term)).map(
    (option) => option.value,
  )
}

/**
 * The "Country" field of a specific-area job: type a city, state or country
 * and pick from the suggested addresses. Figma: 8973:609418.
 *
 * It is the same Google Places lookup as the onboarding address field, with
 * the same "Suggested Address:" rows; what is picked is added as a chip by the
 * form, so the field itself always goes back to empty.
 */
function AreaSearchField({ chosen, onSelect, disabled = false }: AreaSearchFieldProps) {
  const fieldId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState<string[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const term = query.trim()
    const controller = new AbortController()
    // State is only written from the timer, once typing has settled.
    const timer = window.setTimeout(async () => {
      if (term.length < MIN_QUERY_LENGTH) {
        setResults([])
        setFailed(false)
        return
      }
      try {
        const found = await searchPlaces(term, controller.signal)
        if (controller.signal.aborted) return
        setResults(found)
        setFailed(false)
      } catch {
        // Countries need no lookup, so the field still works without Google.
        if (controller.signal.aborted) return
        setResults(countriesMatching(term))
        setFailed(true)
      }
    }, DEBOUNCE_MS)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  useDismiss(open, { inside: [containerRef], onDismiss: () => setOpen(false) })

  const suggestions = results.filter((place) => !chosen.includes(place))

  function pick(place: string) {
    onSelect(place)
    setQuery('')
    setResults([])
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative flex flex-col gap-[6px]">
      <label
        htmlFor={fieldId}
        className="flex h-[9px] items-center pl-[3px] text-body-xs leading-none font-medium-550 text-text-tertiary"
      >
        Country
      </label>
      <SelectionField
        id={fieldId}
        disabled={disabled}
        state={open ? 'focus' : 'placeholder'}
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        onClick={() => setOpen(true)}
        search={{
          value: query,
          onChange: (text) => {
            setQuery(text)
            setOpen(true)
          },
          onFocus: () => setOpen(true),
          onKeyDown: (event) => {
            if (event.key === 'Enter' && suggestions[0]) {
              event.preventDefault()
              pick(suggestions[0])
            }
          },
          placeholder: 'Search',
          'aria-label': 'Country',
        }}
      />
      <HelperText>
        {failed ? LOOKUP_FAILED_HINT : 'Enter the city, state or country where this role is based.'}
      </HelperText>

      {open && suggestions.length > 0 ? (
        // 322px wide, 1px under the field, as the design hangs it.
        <div
          role="listbox"
          aria-label="Suggested addresses"
          className="absolute top-[48px] left-0 z-20 flex w-[322px] flex-col gap-[2px] rounded-lg-12 bg-bg-secondary p-[4px] shadow-md outline-[0.5px] -outline-offset-[0.5px] outline-border-light"
        >
          {suggestions.map((place) => (
            <ListItemLocation
              key={place}
              title="Suggested Address:"
              address={place}
              onClick={() => pick(place)}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export { AreaSearchField }
export type { AreaSearchFieldProps }
