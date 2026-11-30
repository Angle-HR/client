'use client'

import { useState } from 'react'

import { SortItem, SortSelection } from '@/components/ui/filter'
import { FILTER_MENU, SORT_SELECTION, type SortOrder } from '@/components/ui/filter/filter.figma'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { MaskIcon } from '@/components/ui/icons/mask-icon'
import { ListItemSelected } from '@/components/ui/list'

const ORDERS: SortOrder[] = ['ascending', 'descending']

/**
 * Figma's sort chip with its open state: the two orders, each with its
 * bars-arrow icon, the current one ticked.
 */
export default function FilterSort() {
  const [open, setOpen] = useState(false)
  const [order, setOrder] = useState<SortOrder>('descending')
  const [removed, setRemoved] = useState(false)

  return (
    <div className="flex h-[120px] items-start">
      {removed ? (
        <button
          type="button"
          className="cursor-pointer text-body-s text-text-secondary underline"
          onClick={() => setRemoved(false)}
        >
          Put the sort back
        </button>
      ) : (
        <SortItem aria-label="Sort" onRemove={() => setRemoved(true)}>
          <SortSelection
            order={order}
            open={open}
            onOpenChange={setOpen}
            menu={
              <FloatingInput width={FILTER_MENU.width} listProps={{ 'aria-label': 'Order' }}>
                <FloatingInputSection>
                  {ORDERS.map((option) => (
                    <ListItemSelected
                      key={option}
                      mainText={FILTER_MENU.sortOptions[option]}
                      icon={
                        <MaskIcon
                          src={`/dashboard/icons/${SORT_SELECTION.icon[option]}.svg`}
                          size={14}
                        />
                      }
                      selected={order === option}
                      onClick={() => {
                        setOrder(option)
                        setOpen(false)
                      }}
                    />
                  ))}
                </FloatingInputSection>
              </FloatingInput>
            }
          >
            Total Applicant
          </SortSelection>
        </SortItem>
      )}
    </div>
  )
}
