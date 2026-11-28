'use client'

import { useState } from 'react'

import { Tabs } from '@/components/ui/tabs'

const TABS = [
  { key: 'all', label: 'All Job Listing', count: 32 },
  { key: 'drafts', label: 'Drafts', count: 12 },
  { key: 'archived', label: 'Archived', count: 2 },
  { key: 'templates', label: 'Templates', count: 2 },
] as const

type JobsTab = (typeof TABS)[number]['key']

export default function TabsOverview() {
  const [tab, setTab] = useState<JobsTab>('all')
  return (
    <div className="w-[440px]">
      <Tabs aria-label="Job listings" tabs={TABS} value={tab} onValueChange={setTab} />
    </div>
  )
}
