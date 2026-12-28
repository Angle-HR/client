'use client'

import { useState } from 'react'

import { ReviewersPicker, type ReviewerOption } from '@/components/applications/reviewers-picker'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { AvatarStack } from '@/components/ui'
import { listNames, shortNames } from '@/lib/jobs/people'

const PEOPLE: ReviewerOption[] = [
  { id: 'alice', name: 'Alice Morgan', colour: 'purple' },
  { id: 'dylan', name: 'Dylan Reyes', colour: 'blue' },
  { id: 'lucas', name: 'Lucas Meyer', colour: 'green' },
  { id: 'sofia', name: 'Sofia Martinez', colour: 'orange' },
]

// Click the chip and tick people. Move the mouse away and the list closes.
export default function PeoplePickersReviewers() {
  const [ids, setIds] = useState(['alice', 'dylan'])
  const picked = PEOPLE.filter((person) => ids.includes(person.id))
  return (
    <ReviewersPicker
      people={PEOPLE}
      selectedIds={ids}
      onChange={setIds}
      label={shortNames(picked.map((person) => person.name)) || 'Add people'}
      fullLabel={listNames(picked.map((person) => person.name)) || 'none'}
      icon={
        picked.length > 0 ? (
          <AvatarStack size={14}>
            {picked.map((person) => (
              <PersonAvatar key={person.id} person={person} circular />
            ))}
          </AvatarStack>
        ) : undefined
      }
    />
  )
}
