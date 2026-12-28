'use client'

import { ManagersChip } from '@/components/jobs/managers-chip'

import type { JobManager } from '@/lib/jobs/types'

const PEOPLE: JobManager[] = [
  { name: 'Alice Morgan', colour: 'purple' },
  { name: 'Dylan Reyes', colour: 'blue' },
  { name: 'Lucas Meyer', colour: 'green' },
  { name: 'Sofia Martinez', colour: 'orange' },
]

// One person, then two, three and four. The tile turns from a plus to dots
// beyond three.
export default function PeoplePickersChip() {
  return (
    <div className="flex flex-wrap items-center gap-[24px]">
      {[1, 2, 3, 4].map((count) => (
        <ManagersChip key={count} managers={PEOPLE.slice(0, count)} />
      ))}
    </div>
  )
}
