'use client'

import { useState, type ReactElement, type ReactNode } from 'react'

import { Floating, toAnchor, type AnchorRect } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Chip, ListItemDefault, ListItemSelected } from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'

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

/**
 * The reviewers chip and the list it opens. Figma: 10670:729493, where the
 * design system's Floating Input (search, then one section of 32px selected
 * list items with avatars) sits 2px under the chip and 2px left of it, 168px
 * wide. Ticking or unticking someone saves at once; the list stays open so
 * several people can be changed in a row.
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
  const [query, setQuery] = useState('')
  const open = anchor !== null

  const term = query.trim().toLowerCase()
  const shown = term ? people.filter((person) => person.name.toLowerCase().includes(term)) : people

  function toggle(id: string) {
    onChange(
      selectedIds.includes(id)
        ? selectedIds.filter((selected) => selected !== id)
        : [...selectedIds, id],
    )
  }

  function close() {
    setAnchor(null)
    setQuery('')
  }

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
        onClick={(event) => {
          if (open) close()
          else setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
        }}
      />
      {anchor ? (
        <Floating
          anchor={anchor}
          // Figma: x 67.93 against the chip's 70, y 22.44 under a 20px row.
          place={() => ({ top: anchor.bottom + 2.44, left: anchor.left - 2.07 })}
          onClose={close}
          focusFirstItem={false}
        >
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
            listProps={{ 'aria-label': 'Team', 'aria-multiselectable': true }}
          >
            <FloatingInputSection>
              {shown.map((person) => (
                <ListItemSelected
                  key={person.id}
                  mainText={person.name}
                  icon={<PersonAvatar person={person} size={16} />}
                  selected={selectedIds.includes(person.id)}
                  onClick={() => toggle(person.id)}
                />
              ))}
              {shown.length === 0 ? (
                <ListItemDefault withIcon={false} mainText="No matches" disabled />
              ) : null}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

export { ReviewersPicker }
export type { ReviewerOption, ReviewersPickerProps }
