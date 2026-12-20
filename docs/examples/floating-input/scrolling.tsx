'use client'

import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { ListItemDefault } from '@/components/ui/list'

const CITIES = [
  'Amsterdam',
  'Barcelona',
  'Berlin',
  'Bristol',
  'Copenhagen',
  'Dublin',
  'Edinburgh',
  'Lisbon',
  'London',
  'Madrid',
  'Manchester',
  'Paris',
]

export default function FloatingInputScrolling() {
  return (
    // Always on the page, so it doesn't take focus when the page loads.
    <FloatingInput
      autoFocusSearch={false}
      maxHeight={180}
      search={<FloatingInputSearch aria-label="Search offices" />}
      listProps={{ 'aria-label': 'Offices' }}
    >
      <FloatingInputSection title="Offices">
        {CITIES.map((city) => (
          <ListItemDefault key={city} mainText={city} withIcon={false} />
        ))}
      </FloatingInputSection>
    </FloatingInput>
  )
}
