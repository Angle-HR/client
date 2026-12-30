'use client'

import { useState } from 'react'

import { TimeInput, type TimeParts } from '@/components/ui/input'
import { Divider } from '@/components/ui/notification'

// Figma's availability row (12174:280559): two 25px times with no button and
// no label, 6px apart, with an 8px divider between them. 92px wide rather than
// Figma's 88px, so every time has at least 8px on both sides.
export default function TimeInputWithoutButton() {
  const [from, setFrom] = useState<TimeParts>({ hour: '11', minute: '30', period: 'AM' })
  const [to, setTo] = useState<TimeParts>({ hour: '05', minute: '00', period: 'PM' })
  return (
    // The height leaves room for the list below.
    <div className="h-[200px]">
      <div className="flex items-center gap-[6px]">
        <TimeInput
          label="Monday from"
          value={from}
          onChange={setFrom}
          size="sm"
          withButton={false}
          hideLabel
          className="w-[5.75rem] shrink-0"
        />
        {/* The divider fills its box; Figma's is 8px wide. */}
        <span className="w-[8px] shrink-0">
          <Divider />
        </span>
        <TimeInput
          label="Monday to"
          value={to}
          onChange={setTo}
          size="sm"
          withButton={false}
          hideLabel
          className="w-[5.75rem] shrink-0"
        />
      </div>
    </div>
  )
}
