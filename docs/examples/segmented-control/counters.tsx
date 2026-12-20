'use client'

import { useState } from 'react'

import { SegmentedControl } from '@/components/ui/segmented-control'

const OPTIONS = [
  { key: 'open', label: 'Open', count: 12 },
  { key: 'closed', label: 'Closed', count: 3 },
] as const

type Status = (typeof OPTIONS)[number]['key']

export default function SegmentedControlCounters() {
  const [status, setStatus] = useState<Status>('open')
  return (
    <SegmentedControl
      aria-label="Job status"
      options={OPTIONS}
      value={status}
      onValueChange={setStatus}
    />
  )
}
