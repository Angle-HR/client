'use client'

import { useState } from 'react'

import { JobRowMenu } from '@/components/jobs/job-menus'
import { TableMoreButton } from '@/components/ui/table'
import { JOB_FIXTURES } from '@/lib/jobs/fixtures'

const JOB = JOB_FIXTURES.find((job) => job.status === 'open') ?? JOB_FIXTURES[0]!

// The job menu. Press the ···, or right-click the row: `atPoint` starts the
// menu at the pointer instead of beside the button.
export default function MenusOverview() {
  const [menu, setMenu] = useState<{ anchor: DOMRect; atPoint: boolean } | null>(null)
  const [last, setLast] = useState('')
  return (
    <div className="flex w-[420px] max-w-full flex-col gap-[12px]">
      <div
        onContextMenu={(event) => {
          event.preventDefault()
          setMenu({ anchor: new DOMRect(event.clientX, event.clientY, 0, 0), atPoint: true })
        }}
        className="flex h-[40px] items-center justify-between rounded-lg-10 px-[12px] outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
      >
        <span className="text-body-s font-medium text-text-primary">{JOB.title}</span>
        <TableMoreButton
          label={`More actions for ${JOB.title}`}
          open={menu !== null}
          onOpen={(anchor) => setMenu({ anchor, atPoint: false })}
        />
      </div>
      <p aria-live="polite" className="min-h-[20px] text-body-s text-text-secondary">
        {last}
      </p>
      {menu ? (
        <JobRowMenu
          job={JOB}
          anchor={menu.anchor}
          atPoint={menu.atPoint}
          canChangeClosingDate
          onAction={(action) => setLast(`Picked: ${action}`)}
          onChangeStatus={(status) => setLast(`Change status: ${status}`)}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </div>
  )
}
