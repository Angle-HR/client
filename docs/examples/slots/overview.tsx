import { ListItemDefault } from '@/components/ui/list'
import { Slots } from '@/components/ui/slots'

export default function SlotsOverview() {
  return (
    <Slots padding="tight" className="w-[246px]">
      <ul className="flex flex-col">
        <ListItemDefault mainText="Edit role" withIcon={false} />
        <ListItemDefault mainText="Duplicate" withIcon={false} />
        <ListItemDefault mainText="Archive" withIcon={false} />
      </ul>
    </Slots>
  )
}
