'use client'

import { useState } from 'react'

import { Button, TextInput } from '@/components/ui'
import { leavePage, UnsavedChanges } from '@/components/unsaved-changes'

const SAVED = 'Product Designer'

// Change the title, then press Leave, or any link on this page. Saving or
// discarding puts it back to nothing unsaved.
export default function UnsavedChangesOverview() {
  const [saved, setSaved] = useState(SAVED)
  const [title, setTitle] = useState(SAVED)
  const unsaved = title !== saved
  return (
    <div className="flex w-[320px] max-w-full flex-col gap-[12px]">
      {unsaved ? <UnsavedChanges /> : null}
      <TextInput
        label="Job title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <div className="flex gap-[8px]">
        <Button size="sm" disabled={!unsaved} onClick={() => setSaved(title)}>
          Save
        </Button>
        {/* On a real page this would go somewhere, such as router.push('/dashboard/jobs'). */}
        <Button variant="secondary" size="sm" onClick={() => leavePage(() => setTitle(saved))}>
          Leave
        </Button>
      </div>
    </div>
  )
}
