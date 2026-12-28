'use client'

import { PersonCard, type PersonCardPerson } from '@/components/applications/person-card'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Chip } from '@/components/ui'

const ALICE: PersonCardPerson = {
  name: 'Alice Morgan',
  colour: 'purple',
  email: 'alice@example.com',
  team: 'Design',
  timezone: 'Europe/London',
}
// No team or time zone: those rows are left out.
const DYLAN: PersonCardPerson = { name: 'Dylan Reyes', colour: 'blue', email: 'dylan@example.com' }

// Rest the pointer on a name.
export default function PeoplePickersPersonCard() {
  return (
    <div className="flex flex-wrap items-center gap-[24px]">
      {[ALICE, DYLAN].map((person) => (
        <PersonCard key={person.name} person={person}>
          <Chip label={person.name} icon={<PersonAvatar person={person} circular />} />
        </PersonCard>
      ))}
    </div>
  )
}
