'use client'

import { useState } from 'react'

import { LinearScale } from '@/components/ui/linear-scale'

export default function LinearScaleOverview() {
  const [value, setValue] = useState<number | null>(7)
  return (
    <div className="flex flex-col gap-[8px]">
      <LinearScale
        aria-label="How likely are you to recommend us?"
        value={value}
        onChange={setValue}
      />
      <p className="text-body-s text-text-secondary">Chosen: {value ?? 'none'}</p>
    </div>
  )
}
