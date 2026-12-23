'use client'

import { useState } from 'react'

import { SelectionToolbar } from '@/components/jobs/selection-toolbar'
import { Button } from '@/components/ui/button'
import { statusTargets } from '@/lib/jobs/actions'

// The bar the jobs page shows once jobs are ticked: Figma's
// Table/SelectionToolbar (7075:115583). It sits 24px above the bottom of the
// nearest `relative` box.
const SELECTED = [{ status: 'open' }, { status: 'open' }] as const

export default function SelectionBarOverview() {
  const [shown, setShown] = useState(true)
  const [last, setLast] = useState('')
  return (
    <div className="relative flex min-h-[240px] w-[540px] flex-col items-center gap-[12px]">
      <Button
        variant="secondary"
        size="sm"
        disabled={shown}
        onClick={() => {
          setShown(true)
          setLast('')
        }}
      >
        Select 2 jobs
      </Button>
      <p aria-live="polite" className="text-body-s text-text-secondary">
        {last}
      </p>
      {shown ? (
        <SelectionToolbar
          count={SELECTED.length}
          statusOptions={statusTargets([...SELECTED])}
          showClosingDate
          onChangeStatus={(status) => setLast(`Change status: ${status}`)}
          onChangeClosingDate={() => setLast('Change closing date')}
          onAssign={() => setLast('Assign to…')}
          onDuplicate={() => setLast('Duplicate')}
          onCopyLinks={() => setLast('Copy links')}
          onExport={() => setLast('Export selection')}
          onDelete={() => setLast('Delete')}
          onClear={() => setShown(false)}
        />
      ) : null}
    </div>
  )
}
