'use client'

import { useState } from 'react'

import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { ListItemDefault, ListItemWithIcon } from '@/components/ui/list'

// Figma's candidate menu (ATS / Job Screening Flow, 11311:249912): 24px rows
// with 13px Solid icons in text/tertiary, "Move to stage" with a chevron, and
// a red "Delete candidate" under a line (a 32px row inside a 24px one in
// Figma, so it shows 24px tall).
const ACTIONS = [
  { label: 'View candidate', icon: 'eye' },
  { label: 'Send email', icon: 'envelope' },
  { label: 'Schedule interview', icon: 'calendar' },
  { label: 'Move to stage', icon: 'chevron-double-right', more: true },
  { label: 'Disqualify', icon: 'minus-circle' },
  { label: 'Add note', icon: 'pencil-square' },
  { label: 'Follow', icon: 'user-plus' },
  { label: 'Download CV', icon: 'arrow-down-tray' },
]

const solid = (name: string, size: number) => (
  <MaskIcon src={`/dashboard/icons/${name}-solid.svg`} size={size} />
)

export default function FloatingInputOverview() {
  const [query, setQuery] = useState('')
  const match = (label: string) => label.toLowerCase().includes(query.trim().toLowerCase())
  const actions = ACTIONS.filter((action) => match(action.label))

  return (
    // Always on the page, so it doesn't take focus when the page loads.
    <FloatingInput
      autoFocusSearch={false}
      search={
        <FloatingInputSearch
          aria-label="Search actions"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      }
      listProps={{ 'aria-label': 'Candidate actions' }}
    >
      {actions.length > 0 ? (
        <FloatingInputSection border>
          {actions.map((action) =>
            action.more ? (
              <ListItemWithIcon
                key={action.label}
                size={24}
                mainText={action.label}
                icon={solid(action.icon, 13)}
                trailingIcon={solid('chevron-right', 14)}
              />
            ) : (
              <ListItemDefault
                key={action.label}
                size={24}
                mainText={action.label}
                icon={solid(action.icon, 13)}
              />
            ),
          )}
        </FloatingInputSection>
      ) : null}
      {match('Delete candidate') ? (
        <FloatingInputSection>
          <ListItemDefault danger size={24} mainText="Delete candidate" icon={solid('trash', 13)} />
        </FloatingInputSection>
      ) : null}
    </FloatingInput>
  )
}
