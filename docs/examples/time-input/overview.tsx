'use client'

import { useState } from 'react'

import { EMPTY_TIME, TimeInput } from '@/components/ui/input'

export default function TimeInputOverview() {
  const [time, setTime] = useState(EMPTY_TIME)
  return (
    <div className="flex h-[220px] w-[128px] flex-col">
      <TimeInput label="Start time" value={time} onChange={setTime} />
    </div>
  )
}
