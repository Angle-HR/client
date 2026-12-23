'use client'

import { NoMatches } from '@/components/dashboard/no-matches'

// The jobs page's version, in a box as tall as a short list. The parent is a
// flex column, so the block centres in the space the list would fill.
export default function NoMatchesOverview() {
  return (
    <div className="flex min-h-[260px] w-full flex-col">
      <NoMatches noun="job" hidden={16} onClear={() => {}} />
    </div>
  )
}
