'use client'

import { useState } from 'react'

import { JOB_STATUS_ORDER } from '@/components/jobs/job-status'
import { JobsTable } from '@/components/jobs/jobs-table'
import { JOB_FIXTURES } from '@/lib/jobs/fixtures'

// The jobs page's list, the real component with demo jobs: Figma's "Table
// View" (7964:468485). Hover a row, tick a few, open the "···" or collapse a
// group. Scroll sideways when the page is narrower than 900px.
const GROUPS = JOB_STATUS_ORDER.filter((status) => status !== 'archived').map((status) => ({
  status,
  jobs: JOB_FIXTURES.filter((job) => job.status === status).slice(0, 3),
}))

export default function TableOverview() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [menuJobId, setMenuJobId] = useState<string | null>(null)
  return (
    <div className="max-h-[420px] w-full overflow-auto">
      <JobsTable
        groups={GROUPS}
        selectedIds={selected}
        menuJobId={menuJobId}
        onSelect={(jobId) =>
          setSelected((previous) => {
            const next = new Set(previous)
            if (next.has(jobId)) next.delete(jobId)
            else next.add(jobId)
            return next
          })
        }
        onOpenMenu={(jobId) => setMenuJobId((open) => (open === jobId ? null : jobId))}
        onOpenJob={() => {}}
      />
    </div>
  )
}
