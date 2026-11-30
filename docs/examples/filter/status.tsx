'use client'

import { useState } from 'react'

import { FilterLogic, FilterSelection, FilteringItem } from '@/components/ui/filter'
import { FILTER_MENU } from '@/components/ui/filter/filter.figma'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { ListItemDefault } from '@/components/ui/list'

// Figma's Filter-selection Icon menu: the job statuses with Solid icons in
// text/tertiary.
const STATUSES = [
  { label: 'Open jobs', icon: 'play-circle-solid' },
  { label: 'Paused jobs', icon: 'pause-circle-solid' },
  { label: 'Draft', icon: 'minus-circle-solid' },
  { label: 'Closed', icon: 'check-circle-solid' },
  { label: 'Archived', icon: 'stop-solid' },
  { label: 'Expired', icon: 'stop-end-solid' },
]

const icon = (name: string) => <MaskIcon src={`/dashboard/icons/${name}.svg`} size={14} />

/**
 * One value with an icon: Figma's Icon segment, whose menu lists the
 * statuses. Its left corners are rounded, as in Figma, even in the middle of
 * the chip (you'll see it on hover).
 */
export default function FilterStatus() {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState(STATUSES[0] ?? { label: '', icon: '' })

  return (
    <div className="flex h-[260px] items-start">
      <FilteringItem aria-label="Status filter" removeLabel="Remove Status filter">
        <FilterSelection kind="icon" hoverable={false} visual={icon('tag-solid')}>
          Status
        </FilterSelection>
        <FilterLogic>is</FilterLogic>
        <FilterSelection
          kind="icon"
          visual={icon(status.icon)}
          open={open}
          onOpenChange={setOpen}
          menu={
            <FloatingInput width={FILTER_MENU.width} listProps={{ 'aria-label': 'Statuses' }}>
              <FloatingInputSection>
                {STATUSES.map((option) => (
                  <ListItemDefault
                    key={option.label}
                    mainText={option.label}
                    icon={icon(option.icon)}
                    selected={status.label === option.label}
                    onClick={() => {
                      setStatus(option)
                      setOpen(false)
                    }}
                  />
                ))}
              </FloatingInputSection>
            </FloatingInput>
          }
        >
          {status.label}
        </FilterSelection>
      </FilteringItem>
    </div>
  )
}
