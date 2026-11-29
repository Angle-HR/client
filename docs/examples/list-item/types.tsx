'use client'

import { useState } from 'react'

import { IconButton } from '@/components/ui/button'
import {
  ListItemButton,
  ListItemMultiSelect,
  ListItemSelected,
  ListItemToggle,
  ListItemWithIcon,
} from '@/components/ui/list'
import { Slots } from '@/components/ui/slots'

import { RowIcon } from './icon'

const PEOPLE = ['Ada Obi', 'Ben Kamau', 'Chloe Smith']

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col gap-[6px]">
      <Slots padding="tight" className="w-[220px]">
        <ul role="listbox" aria-label={title} className="flex flex-col">
          {children}
        </ul>
      </Slots>
      <figcaption className="text-caption-m text-text-tertiary">{title}</figcaption>
    </figure>
  )
}

export default function ListItemTypes() {
  const [picked, setPicked] = useState('Ben Kamau')
  const [checked, setChecked] = useState<string[]>(['Ada Obi'])
  const [notify, setNotify] = useState(true)
  return (
    <div className="flex flex-wrap items-start gap-[24px]">
      <Card title="With icon">
        <ListItemWithIcon mainText="Block sender" icon={<RowIcon name="user" />} />
        <ListItemWithIcon mainText="Block domain" icon={<RowIcon name="envelope" />} disabled />
      </Card>
      <Card title="Selected">
        {PEOPLE.map((p) => (
          <ListItemSelected
            key={p}
            mainText={p}
            icon={<RowIcon name="user" />}
            selected={picked === p}
            onClick={() => setPicked(p)}
          />
        ))}
      </Card>
      <Card title="Multi-select">
        {PEOPLE.map((p) => (
          <ListItemMultiSelect
            key={p}
            mainText={p}
            icon={<RowIcon name="user" />}
            selected={checked.includes(p)}
            onChange={(on) => setChecked((c) => (on ? [...c, p] : c.filter((x) => x !== p)))}
          />
        ))}
      </Card>
      <Card title="Button (hover a row)">
        <ListItemButton
          mainText="Interview notes"
          icon={<RowIcon name="pencil" />}
          trailingButton={
            <IconButton
              variant="light"
              size="sm"
              aria-label="Search notes"
              icon={<RowIcon name="magnifying-glass" />}
            />
          }
        />
        <ListItemButton
          mainText="Offer letter"
          icon={<RowIcon name="envelope" />}
          button="two"
          trailingButton={
            <IconButton
              variant="light-w-hover"
              size="sm"
              aria-label="Edit"
              icon={<RowIcon name="pencil" />}
            />
          }
          trailingButton2={
            <IconButton
              variant="light-w-hover"
              size="sm"
              aria-label="Delete"
              icon={<RowIcon name="trash" />}
            />
          }
        />
      </Card>
      <figure className="flex w-[220px] flex-col gap-[6px]">
        <ListItemToggle
          mainText="Email me"
          subText="Daily"
          icon={<RowIcon name="envelope" />}
          checked={notify}
          onChange={setNotify}
        />
        <figcaption className="text-caption-m text-text-tertiary">Toggle</figcaption>
      </figure>
    </div>
  )
}
