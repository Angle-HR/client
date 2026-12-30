'use client'

import { useState, type ReactElement, type ReactNode } from 'react'

import { Floating, toAnchor, type AnchorRect, underOrOver } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Chip, ListItemDefault, ListItemSelected } from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { useCloseOnLeave } from '@/components/ui/shared/use-close-on-leave'

import type { PersonColour } from '@/lib/jobs/types'

/** Someone who can be picked as a reviewer. */
interface ReviewerOption {
  id: string
  name: string
  colour: PersonColour
  avatarUrl?: string
}

interface ReviewersPickerProps {
  /** Everyone who can review: the workspace's people, less the job's creator. */
  people: ReviewerOption[]
  /** The ids of the current reviewers. */
  selectedIds: string[]
  onChange: (ids: string[]) => void
  /** The chip's label, such as "Alice Morgan, Bob Okafor and 2 others". */
  label: string
  /** Every name, for screen readers, when `label` shortens the list. */
  fullLabel?: string
  /** The chip's avatar or avatar stack. */
  icon?: ReactNode
}

interface PeopleListProps {
  people: ReviewerOption[]
  selectedIds: readonly string[]
  onToggle: (id: string) => void
  /** Names the list for screen readers. */
  'aria-label': string
}

/**
 * The people list a picker opens: Figma 10670:729493's Floating Input, 168px,
 * a search box, then one section of 32px selected list items with 16px
 * avatars. Ticking stays open, so several people can be changed in a row. A
 * fresh search each time it opens.
 */
function PeopleList({ people, selectedIds, onToggle, 'aria-label': label }: PeopleListProps) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const shown = term ? people.filter((person) => person.name.toLowerCase().includes(term)) : people
  return (
    <FloatingInput
      width={168}
      maxHeight={304}
      search={
        <FloatingInputSearch
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search…"
          aria-label="Search people"
          autoFocus
        />
      }
      listProps={{ 'aria-label': label, 'aria-multiselectable': true }}
    >
      <FloatingInputSection>
        {shown.map((person) => (
          <ListItemSelected
            key={person.id}
            mainText={person.name}
            icon={<PersonAvatar person={person} size={16} />}
            selected={selectedIds.includes(person.id)}
            onClick={() => onToggle(person.id)}
          />
        ))}
        {shown.length === 0 ? (
          <ListItemDefault withIcon={false} mainText="No matches" disabled />
        ) : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

/**
 * The reviewers chip and the list it opens. Figma: 10670:729493, where the
 * design system's Floating Input (search, then one section of 32px selected
 * list items with avatars) sits 2px under the chip and 2px left of it, 168px
 * wide. Ticking or unticking someone saves at once; the list stays open so
 * several people can be changed in a row, and closes 500ms after the mouse
 * leaves the chip and the list (not in Figma).
 */
function ReviewersPicker({
  people,
  selectedIds,
  onChange,
  label,
  fullLabel = label,
  icon,
}: ReviewersPickerProps): ReactElement {
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const open = anchor !== null

  function toggle(id: string) {
    onChange(
      selectedIds.includes(id)
        ? selectedIds.filter((selected) => selected !== id)
        : [...selectedIds, id],
    )
  }

  function close() {
    setAnchor(null)
  }

  const leave = useCloseOnLeave(open, close, 500)

  return (
    <>
      <Chip
        label={label}
        icon={icon}
        withIcon={Boolean(icon)}
        // The chip keeps its hover fill while its list is open, as in Figma.
        state={open ? 'hover' : 'rest'}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Team: ${fullLabel}. Change team`}
        {...leave}
        onClick={(event) => {
          if (open) close()
          else setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
        }}
      />
      {anchor ? (
        <Floating
          anchor={anchor}
          // Figma: x 67.93 against the chip's 70, y 22.44 under a 20px row.
          place={(size) => underOrOver(anchor, size, { gap: 2.44, left: anchor.left - 2.07 })}
          onClose={close}
          focusFirstItem={false}
        >
          {/* Boxless: it only listens for the mouse coming and going. */}
          <div className="contents" {...leave}>
            <PeopleList
              people={people}
              selectedIds={selectedIds}
              onToggle={toggle}
              aria-label="Team"
            />
          </div>
        </Floating>
      ) : null}
    </>
  )
}

export { PeopleList, ReviewersPicker }
export type { PeopleListProps, ReviewerOption, ReviewersPickerProps }
