'use client'

import { useState } from 'react'

import { TextButton } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { Tabs } from '@/components/ui/tabs'

const TABS = [
  { key: 'all', label: 'All Job Listing', count: 32 },
  { key: 'drafts', label: 'Drafts', count: 12 },
  { key: 'archived', label: 'Archived', count: 2 },
  { key: 'templates', label: 'Templates', count: 2 },
] as const

type JobsTab = (typeof TABS)[number]['key']

const icon = (name: string, size: number) => (
  <MaskIcon src={`/dashboard/icons/${name}.svg`} size={size} />
)

export default function TabsJobsBar() {
  const [tab, setTab] = useState<JobsTab>('all')
  return (
    <div className="w-[720px]">
      <Tabs
        aria-label="Job listings"
        tabs={TABS}
        value={tab}
        onValueChange={setTab}
        // The current view: 10px padding round an 11px icon.
        leading={
          <span className="inline-flex p-[10px] text-text-primary">
            {icon('list-bullet-outline', 11)}
          </span>
        }
        trailing={
          <>
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={icon('funnel-outline', 11)}
              iconLeftSize={11}
            >
              Filter
            </TextButton>
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={icon('bars-arrow-up-solid', 10)}
            >
              Sort
            </TextButton>
            <TextButton
              size="sm"
              wrapped
              underline="never"
              iconLeft={icon('view-columns-outline', 11)}
              iconLeftSize={11}
            >
              Grid view
            </TextButton>
          </>
        }
      />
    </div>
  )
}
