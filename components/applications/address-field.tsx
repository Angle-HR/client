'use client'

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from 'react'

import { Floating, toAnchor, underOrOver, type AnchorRect } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Chip, ListItemDefault } from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'

import type { JobManager } from '@/lib/jobs/types'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const MAX_ROWS = 6

/** Teammates with a name, or an address, starting with what's typed. */
function matching(people: ReadonlyArray<JobManager>, term: string): JobManager[] {
  const typed = term.trim().toLowerCase()
  if (!typed) return []
  return people
    .filter(({ name, email }) => {
      const whole = name.toLowerCase()
      return (
        whole.startsWith(typed) ||
        whole.split(/\s+/).some((part) => part.startsWith(typed)) ||
        email?.toLowerCase().startsWith(typed)
      )
    })
    .slice(0, MAX_ROWS)
}

/**
 * Cc and Bcc: a typed address becomes a chip on Enter, comma or leaving the
 * field. Typing suggests teammates (Figma 13162:128091), never other
 * candidates.
 */
function AddressField({
  label,
  addresses,
  people,
  taken,
  autoFocus = false,
  teamOnly = false,
  onInvalid,
  onChange,
}: {
  label: string
  addresses: string[]
  /** The team, for the suggestions and the names on the chips. */
  people: ReadonlyArray<JobManager>
  /** Everyone already on the email, who isn't suggested again. */
  taken: ReadonlyArray<string>
  autoFocus?: boolean
  /** Takes a teammate's name or address, and no one else's. */
  teamOnly?: boolean
  /** Whether what was typed was refused. */
  onInvalid?: (invalid: boolean) => void
  onChange: (next: string[]) => void
}): ReactElement {
  const id = useId()
  const row = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  // Red only once they try to add it (Enter, comma or leaving the field) and
  // it isn't an address; typing again clears it (the user's call, 30 Dec).
  const [invalid, setRefused] = useState(false)
  function setInvalid(refused: boolean): void {
    setRefused(refused)
    onInvalid?.(refused)
  }
  const [at, setAt] = useState<AnchorRect | null>(null)
  const [active, setActive] = useState(0)

  const used = new Set(taken.map((address) => address.toLowerCase()))
  const shown = at
    ? matching(
        people.filter(({ email }) => email && !used.has(email.toLowerCase())),
        draft,
      )
    : []
  const current = shown[Math.min(active, shown.length - 1)]

  // The chips scroll sideways once they fill the row: the last one stays in sight.
  useLayoutEffect(() => {
    const chips = row.current?.querySelector('[data-part="chips"]')
    if (chips) chips.scrollLeft = chips.scrollWidth
  }, [addresses.length])

  function add(address: string): void {
    if (!addresses.some((item) => item.toLowerCase() === address.toLowerCase()))
      onChange([...addresses, address])
    setDraft('')
    setInvalid(false)
    setAt(null)
  }

  function commit(): void {
    setAt(null)
    const value = draft.trim().replace(/,$/, '')
    if (!value) return
    const typed = value.toLowerCase()
    const mates = teamOnly
      ? people.filter(
          ({ name, email }) =>
            email && (name.toLowerCase() === typed || email.toLowerCase() === typed),
        )
      : []
    // Two teammates with one name: they pick from the list, or type the address.
    if (teamOnly ? mates.length === 1 : EMAIL.test(value)) add(mates[0]?.email ?? value)
    else setInvalid(true)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.nativeEvent.isComposing) return
    if (current && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((shown.indexOf(current) + step + shown.length) % shown.length)
    } else if (current?.email && (event.key === 'Enter' || event.key === 'Tab')) {
      event.preventDefault()
      add(current.email)
    } else if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      commit()
    } else if (event.key === 'Backspace' && draft === '' && addresses.length > 0) {
      onChange(addresses.slice(0, -1))
    }
  }

  return (
    <div ref={row} className="flex min-w-0 flex-1">
      <FloatingInputSearch
        ref={field}
        size="small"
        hoverBorder
        prefixIcon={false}
        // The chips give way, so there is always room to type.
        className="min-w-0 flex-1 [&_[data-part=chips]]:min-w-0 [&_[data-part=chips]]:shrink [&_[data-part=chips]]:[scrollbar-width:none] [&_[data-part=chips]]:overflow-x-auto [&_[data-part=chips]>*]:shrink-0 [&_input]:min-w-[80px]"
        placeholder="Add recipient"
        aria-label={`${label} recipients`}
        autoFocus={autoFocus}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={current !== undefined}
        aria-controls={current ? `${id}-people` : undefined}
        aria-activedescendant={current ? `${id}-${current.id}` : undefined}
        invalid={invalid}
        chips={
          addresses.length
            ? addresses.map((address) => {
                const person = people.find(
                  ({ email }) => email?.toLowerCase() === address.toLowerCase(),
                )
                return (
                  <Chip
                    key={address}
                    label={person?.name ?? address}
                    withIcon={person !== undefined}
                    icon={person && <PersonAvatar person={person} size={14} />}
                    removable
                    onRemove={() => onChange(addresses.filter((item) => item !== address))}
                  />
                )
              })
            : undefined
        }
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value)
          setInvalid(false)
          setActive(0)
          setAt(row.current && toAnchor(row.current.getBoundingClientRect()))
        }}
        onKeyDown={onKeyDown}
        onBlur={commit}
      />
      {at && current ? (
        <Floating
          anchor={at}
          place={(size) => underOrOver(at, size)}
          focusFirstItem={false}
          inside={[row]}
          onClose={() => setAt(null)}
          returnFocus={() => field.current}
        >
          <FloatingInput
            // As wide as the field.
            width={at.right - at.left}
            listProps={{ id: `${id}-people`, 'aria-label': 'Select a person' }}
            // The caret stays in the field while a name is clicked.
            onMouseDown={(event) => event.preventDefault()}
          >
            <FloatingInputSection title="Select a person">
              {shown.map((person) => (
                <ListItemDefault
                  key={person.id}
                  id={`${id}-${person.id}`}
                  state={person === current ? 'hover' : undefined}
                  selected={person === current}
                  mainText={person.name}
                  subText={person.email}
                  subTextAlignment="left"
                  icon={<PersonAvatar person={person} size={16} />}
                  onClick={() => add(person.email!)}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </div>
  )
}

export { AddressField, matching }
