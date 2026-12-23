'use client'

import { useState } from 'react'

import { EventMenu } from '@/components/ui/event-row/event-menu'

// The ⋮ on an event's row, and on a booking link's row with `width={160}`.
// It opens inside its own box, so leave it room: it isn't clipped here because
// the wrapper is tall enough.
export default function MenusEvent() {
  const [, setMounted] = useState(false)
  return (
    <div className="flex min-h-[130px] w-[240px] items-start justify-end">
      <EventMenu
        title="Second stage interview"
        onCopyLink={() => {}}
        onSendReminder={() => {}}
        onCancel={() => {}}
        onMountedChange={setMounted}
      />
    </div>
  )
}
