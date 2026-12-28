'use client'

import { useState } from 'react'

import { NoteField } from '@/components/applications/notes/note-field'

// Without a team an @ is only text. The second couldn't be saved.
export default function NoteFieldStates() {
  const [plain, setPlain] = useState('')
  const [failed, setFailed] = useState('Asked for two references.')
  return (
    <div className="flex w-[480px] max-w-full flex-col gap-[24px]">
      <NoteField
        label="No team"
        value={plain}
        mentions={[]}
        team={[]}
        failed={false}
        onChange={setPlain}
        onSubmit={() => undefined}
      />
      <NoteField
        label="Couldn’t be saved"
        value={failed}
        mentions={[]}
        team={[]}
        failed
        onChange={setFailed}
        onSubmit={() => undefined}
      />
    </div>
  )
}
