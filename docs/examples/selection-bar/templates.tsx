'use client'

import { useState } from 'react'

import { SelectionToolbar } from '@/components/jobs/selection-toolbar'

// Figma's Template Jobs variant (8928:567647). `pin` is "pin" when none of the
// ticked templates is pinned, "unpin" when all are, and null for a mix.
export default function SelectionBarTemplates() {
  const [pinned, setPinned] = useState(false)
  return (
    <div className="relative min-h-[83px] w-[340px]">
      <SelectionToolbar
        kind="templates"
        count={2}
        pin={pinned ? 'unpin' : 'pin'}
        onPin={() => setPinned(!pinned)}
        onDuplicate={() => {}}
        onDelete={() => {}}
        onClear={() => {}}
      />
    </div>
  )
}
