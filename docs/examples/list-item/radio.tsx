'use client'

import { useState } from 'react'

import { ListItemRadioSelection } from '@/components/ui/list'

export default function ListItemRadio() {
  const [choice, setChoice] = useState('suggested')
  return (
    <div
      role="radiogroup"
      aria-label="Address to save"
      className="flex w-[260px] flex-col gap-[8px]"
    >
      <ListItemRadioSelection
        name="address"
        label="You entered:"
        value="12 Allen Ave, Ikeja"
        selected={choice === 'entered'}
        onSelect={() => setChoice('entered')}
      />
      <ListItemRadioSelection
        name="address"
        label="Suggested address:"
        value="12 Allen Avenue, Ikeja, Lagos"
        selected={choice === 'suggested'}
        onSelect={() => setChoice('suggested')}
      />
      <ListItemRadioSelection label="Postcode" value="100271" layout="top" disabled />
    </div>
  )
}
