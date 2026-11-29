'use client'

import { useState } from 'react'

import { SegmentedControl } from '@/components/ui/segmented-control'

const OPTIONS = [
  { key: 'annual', label: 'Annual' },
  { key: 'monthly', label: 'Monthly' },
] as const

type Period = (typeof OPTIONS)[number]['key']

export default function SegmentedControlTwoOptions() {
  const [period, setPeriod] = useState<Period>('annual')
  return (
    <SegmentedControl
      aria-label="Pay period"
      options={OPTIONS}
      value={period}
      onValueChange={setPeriod}
    />
  )
}
