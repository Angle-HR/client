'use client'

// States grid for the user chip, drawn from user-chip.figma.ts.
import { Avatar } from '@/components/ui/avatar'
import { UserChip, type UserChipOrder, type UserChipState } from '@/components/ui/avatar/user-chip'

import { StateTable } from './state-table'

const ORDERS: UserChipOrder[] = ['vertical', 'horizontal']
const STATES: UserChipState[] = ['rest', 'hover']

function UserChipStates() {
  return (
    <StateTable
      columns={ORDERS}
      rows={STATES.map((state) => ({
        label: state,
        cells: ORDERS.map((order) => (
          <UserChip
            key={order}
            name="Alice"
            subText="Development"
            order={order}
            state={state}
            avatar={
              <Avatar
                size={24}
                circular
                type="image-border"
                src="/dashboard/avatars/alice.png"
                alt=""
              />
            }
          />
        )),
      }))}
      caption="Both orders at rest and on hover, as in Figma. Hover is pinned here."
    />
  )
}

export { UserChipStates }
