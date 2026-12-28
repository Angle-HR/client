'use client'

import { useState } from 'react'

import { NoteField, type Teammate } from '@/components/applications/notes/note-field'

import type { Mention } from '@/lib/applications/pipeline'

const TEAM: Teammate[] = [
  { id: 'alice', name: 'Alice Morgan', colour: 'purple', role: 'Hiring manager' },
  { id: 'dylan', name: 'Dylan Reyes', colour: 'blue', role: 'Reviewer' },
  { id: 'lucas', name: 'Lucas Meyer', colour: 'green', role: 'Reviewer' },
  { id: 'sofia', name: 'Sofia Martinez', colour: 'orange', role: 'Recruiter' },
]

// Type @ and the start of a name. ↑ and ↓ move, Enter or Tab picks.
export default function NoteFieldOverview() {
  const [value, setValue] = useState('Strong portfolio. @Alice can you book the next interview? ')
  const [mentions, setMentions] = useState<Mention[]>([{ userId: 'alice', name: 'Alice' }])
  return (
    <div className="w-[480px] max-w-full">
      <NoteField
        label="Add a note"
        value={value}
        mentions={mentions}
        team={TEAM}
        failed={false}
        onChange={(next, named) => {
          setValue(next)
          setMentions(named)
        }}
        onSubmit={() => undefined}
      />
    </div>
  )
}
