'use client'

import { useState } from 'react'

import { BulkBar, type SelectGroup } from '@/components/applications/bulk-bar'

import type { PipelineStage, StageKind } from '@/lib/applications/pipeline'

const stage = (kind: StageKind, name: string, position: number): PipelineStage => ({
  id: kind,
  key: kind,
  name,
  kind,
  position,
  count: 0,
  final: kind === 'hired' || kind === 'disqualified',
})

const OPTIONS = [
  stage('shortlisted', 'Shortlisted', 1),
  stage('interview', 'Interview', 2),
  stage('offer', 'Offer', 3),
  stage('hired', 'Hired', 4),
].map((option) => ({ stage: option, enabled: true }))

/** How many people each group ticks in this demo. */
const COUNTS: Record<SelectGroup, number> = { all: 24, new: 5, starred: 3, followed: 2, none: 0 }

// The candidates table's bar. It takes the place of the column titles, so the
// rows don't move. Pick a group from the ▾ to change the count's words.
export default function SelectionBarCandidates() {
  const [group, setGroup] = useState<SelectGroup | undefined>('new')
  const [followed, setFollowed] = useState(false)
  const [starred, setStarred] = useState(false)
  const [last, setLast] = useState('')
  const count = group ? COUNTS[group] : 0
  return (
    <div className="flex w-full flex-col gap-[12px]">
      <div className="h-[32px] w-full overflow-x-auto overflow-y-hidden border-b-[0.5px] border-border-transparent-medium">
        {count > 0 ? (
          <BulkBar
            count={count}
            group={group}
            options={OPTIONS}
            pending={false}
            disabled={false}
            onPick={(to) => setLast(`Move to ${to.name}`)}
            onClear={() => setGroup('none')}
            onSelect={setGroup}
            onEmail={() => setLast('Email')}
            onDisqualify={() => setLast('Disqualify')}
            allFollowed={followed}
            onFollow={setFollowed}
            allStarred={starred}
            onStar={setStarred}
          />
        ) : (
          <button
            type="button"
            className="h-[31px] text-body-xs font-medium text-text-secondary underline"
            onClick={() => setGroup('new')}
          >
            Select the new applicants
          </button>
        )}
      </div>
      <p aria-live="polite" className="min-h-[20px] text-body-s text-text-secondary">
        {last}
      </p>
    </div>
  )
}
