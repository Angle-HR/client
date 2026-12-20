'use client'

import { useState } from 'react'

import { TimeInput, type TimeParts } from '@/components/ui/input'

export default function TimeInputStep() {
  const [time, setTime] = useState<TimeParts>({ hour: '02', minute: '15', period: 'PM' })
  return (
    <div className="flex h-[220px] w-[128px] flex-col">
      <TimeInput label="Interview" value={time} onChange={setTime} step={15} required />
    </div>
  )
}
