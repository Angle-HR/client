'use client'

import { useState } from 'react'

import { SegmentedControl } from '@/components/ui/segmented-control'

const OPTIONS = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
] as const

type Range = (typeof OPTIONS)[number]['key']

export default function SegmentedControlDividers() {
  const [range, setRange] = useState<Range>('day')
  return (
    <SegmentedControl
      aria-label="Calendar range"
      options={OPTIONS}
      value={range}
      onValueChange={setRange}
      dividers
    />
  )
}
