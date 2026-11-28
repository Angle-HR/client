'use client'

import { useState } from 'react'

import { Tabs } from '@/components/ui/tabs'

export default function TabsWithoutCounters() {
  const [tab, setTab] = useState('details')
  return (
    <div className="w-[320px]">
      <Tabs
        aria-label="Candidate"
        tabs={[
          { key: 'details', label: 'Details' },
          { key: 'activity', label: 'Activity' },
          { key: 'notes', label: 'Notes' },
        ]}
        value={tab}
        onValueChange={setTab}
      />
    </div>
  )
}
