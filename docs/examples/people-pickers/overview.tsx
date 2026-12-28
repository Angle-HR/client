'use client'

import { useState } from 'react'

import { ManagersPicker } from '@/components/jobs/managers-picker'

import type { JobManager } from '@/lib/jobs/types'

const PEOPLE: JobManager[] = [
  { id: 'alice', name: 'Alice Morgan', colour: 'purple' },
  { id: 'dylan', name: 'Dylan Reyes', colour: 'blue' },
  { id: 'lucas', name: 'Lucas Meyer', colour: 'green' },
  { id: 'sofia', name: 'Sofia Martinez', colour: 'orange' },
]

// Click the chip, then tick and untick people: it changes as the list does.
export default function PeoplePickersOverview() {
  const [managers, setManagers] = useState(PEOPLE.slice(0, 2))
  return (
    <ManagersPicker
      managers={managers}
      people={PEOPLE}
      onAdd={(person) => setManagers((now) => [...now, person])}
      // A job keeps at least one manager, so the chip never disappears here.
      onRemove={(person) =>
        setManagers((now) => (now.length > 1 ? now.filter((item) => item.id !== person.id) : now))
      }
    />
  )
}
