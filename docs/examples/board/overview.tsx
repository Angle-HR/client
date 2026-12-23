'use client'

import { useState } from 'react'

import { ColumnMenu } from '@/components/jobs/job-menus'
import { JOB_STATUS_ORDER } from '@/components/jobs/job-status'
import { JobsBoard } from '@/components/jobs/jobs-board'
import { JOB_FIXTURES } from '@/lib/jobs/fixtures'

import type { JobStatus } from '@/lib/jobs/types'

// The jobs page's grid view, the real component with demo jobs. Drag a card to
// another column, or Shift-click a few. A click would open the job; here it
// does nothing.
const START = JOB_STATUS_ORDER.flatMap((status) =>
  JOB_FIXTURES.filter((job) => job.status === status).slice(0, 2),
)

export default function BoardOverview() {
  const [jobs, setJobs] = useState(START)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [menu, setMenu] = useState<{ status: JobStatus; anchor: DOMRect } | null>(null)
  const groups = JOB_STATUS_ORDER.map((status) => ({
    status,
    jobs: jobs.filter((job) => job.status === status),
  }))
  return (
    <div className="flex h-[480px] w-full flex-col">
      <JobsBoard
        groups={groups}
        selectedIds={selected}
        menuStatus={menu?.status ?? null}
        onSelect={(id) => {
          const next = new Set(selected)
          if (!next.delete(id)) next.add(id)
          setSelected(next)
        }}
        onOpen={() => {}}
        onMoveJob={(id, status) =>
          setJobs((list) => list.map((job) => (job.id === id ? { ...job, status } : job)))
        }
        onOpenColumnMenu={(status, anchor) => setMenu({ status, anchor })}
      />
      {menu ? (
        <ColumnMenu
          label="Column actions"
          anchor={menu.anchor}
          onSelectAll={() =>
            setSelected(
              new Set(jobs.filter((job) => job.status === menu.status).map((job) => job.id)),
            )
          }
          onExport={() => {}}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </div>
  )
}
