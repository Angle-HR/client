'use client'

import { useState } from 'react'

import { clampLeft } from '@/components/jobs/floating'
import { FloatingMenu, MenuRow } from '@/components/jobs/job-menus'
import { FloatingInputSection } from '@/components/ui/floating-input'
import { TableMoreButton } from '@/components/ui/table'

// A menu of your own: `FloatingMenu` places it and closes it, sections group
// its rows, and `place` says where its top-left corner goes.
export default function MenusCompose() {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const close = () => setAnchor(null)
  return (
    <>
      <TableMoreButton
        label="More actions for Brand kit"
        open={anchor !== null}
        onOpen={setAnchor}
      />
      {anchor ? (
        <FloatingMenu
          label="Actions for Brand kit"
          anchor={anchor}
          width={190}
          place={({ width }) => ({
            top: anchor.bottom + 4,
            left: clampLeft(anchor.left, width),
          })}
          onClose={close}
        >
          <FloatingInputSection border>
            <MenuRow icon="pencil-square-solid" label="Rename" onClick={close} />
            <MenuRow icon="document-duplicate-solid" label="Duplicate" onClick={close} />
          </FloatingInputSection>
          <FloatingInputSection>
            <MenuRow icon="trash-solid" label="Delete" danger onClick={close} />
          </FloatingInputSection>
        </FloatingMenu>
      ) : null}
    </>
  )
}
