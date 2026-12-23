'use client'

import { NoMatches } from '@/components/dashboard/no-matches'

// Without `hidden`, the second line is left out. Use it while the total isn't known.
export default function NoMatchesUnknown() {
  return (
    <div className="flex min-h-[220px] w-full flex-col">
      <NoMatches noun="candidate" onClear={() => {}} />
    </div>
  )
}
