'use client'

import { useState } from 'react'

import { SegmentedControl } from '@/components/ui/segmented-control'

const OPTIONS = [
  { key: 'emails', label: 'Emails', count: 2 },
  { key: 'events', label: 'Events', count: 2 },
] as const

type Feed = (typeof OPTIONS)[number]['key']

export default function SegmentedControlNotAToggle() {
  const [feed, setFeed] = useState<Feed>('events')
  return (
    <SegmentedControl
      aria-label="Activity"
      options={OPTIONS}
      value={feed}
      onValueChange={setFeed}
      toggle={false}
    />
  )
}
