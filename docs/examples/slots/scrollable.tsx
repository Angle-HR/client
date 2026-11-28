import { ListItemDefault } from '@/components/ui/list'
import { Slots } from '@/components/ui/slots'

const CITIES = [
  'Abuja',
  'Accra',
  'Cape Town',
  'Durban',
  'Ibadan',
  'Johannesburg',
  'Kano',
  'Kigali',
  'Lagos',
  'London',
  'Mombasa',
  'Nairobi',
  'Pretoria',
]

export default function SlotsScrollable() {
  return (
    <Slots background="light" padding="tight" scrollable className="h-[200px] w-[246px]">
      <ul className="flex flex-col">
        {CITIES.map((city) => (
          <ListItemDefault key={city} mainText={city} withIcon={false} />
        ))}
      </ul>
    </Slots>
  )
}
