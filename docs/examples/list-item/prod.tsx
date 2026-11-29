'use client'

import { useState } from 'react'

import { ListItemProd } from '@/components/ui/list'

const ADDRESSES = [
  ['12 Allen Avenue', 'Ikeja, Lagos'],
  ['4 Kofo Abayomi Street', 'Victoria Island, Lagos'],
  ['27 Adeola Odeku Street', 'Victoria Island, Lagos'],
]

export default function ListItemProdExample() {
  const [picked, setPicked] = useState(0)
  return (
    <ul role="listbox" aria-label="Suggested addresses" className="flex w-[252px] flex-col">
      {ADDRESSES.map(([title, sub], i) => (
        <ListItemProd
          key={title}
          number={i + 1}
          title={title}
          subText={sub}
          showCheckMark={picked === i}
          onClick={() => setPicked(i)}
        />
      ))}
      <ListItemProd number={4} title="Unit 3, Marina Road" subText="Out of area" disabled />
    </ul>
  )
}
