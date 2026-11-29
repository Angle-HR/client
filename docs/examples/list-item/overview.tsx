import { ListItemDefault } from '@/components/ui/list'
import { Slots } from '@/components/ui/slots'

import { RowIcon } from './icon'

export default function ListItemOverview() {
  return (
    <Slots padding="tight" className="w-[246px]">
      <ul role="listbox" aria-label="Role actions" className="flex flex-col">
        <ListItemDefault mainText="Edit role" icon={<RowIcon name="pencil" />} />
        <ListItemDefault mainText="Email candidate" icon={<RowIcon name="envelope" />} />
        <ListItemDefault mainText="Schedule" icon={<RowIcon name="calendar" />} disabled />
        <ListItemDefault mainText="Delete role" icon={<RowIcon name="trash" />} danger />
      </ul>
    </Slots>
  )
}
