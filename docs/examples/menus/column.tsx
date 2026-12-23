'use client'

import { useState } from 'react'

import { ColumnMenu } from '@/components/jobs/job-menus'
import { TableMoreButton } from '@/components/ui/table'

// A board column's menu: Figma's Table/.Subcomponents/more-button (7122:155007).
export default function MenusColumn() {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  return (
    <>
      <TableMoreButton label="Open jobs column actions" open={anchor !== null} onOpen={setAnchor} />
      {anchor ? (
        <ColumnMenu
          label="Open jobs column actions"
          anchor={anchor}
          onSelectAll={() => {}}
          onExport={() => {}}
          onClose={() => setAnchor(null)}
        />
      ) : null}
    </>
  )
}
