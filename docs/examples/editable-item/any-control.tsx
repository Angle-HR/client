'use client'

import { useState } from 'react'

import { Avatar, getInitials } from '@/components/ui/avatar'
import { EditableItem, EditableItemAdd } from '@/components/ui/editable-item'
import { MaskIcon } from '@/components/ui/icons/mask-icon'

// Figma's swap takes any component, so `control` takes any element: an icon
// for each kind of interview, an avatar for each interviewer.
function Icon({ name }: { name: string }) {
  return (
    <span className="flex size-[24px] items-center justify-center text-text-secondary">
      <MaskIcon src={`/dashboard/icons/${name}.svg`} size={14} />
    </span>
  )
}

const TYPES = [
  { icon: 'video-camera-outline', text: 'Video call' },
  { icon: 'phone-outline', text: 'Phone' },
  { icon: 'map-pin-outline', text: 'In person' },
]

const PEOPLE = [
  { id: 'ada', colour: 'purple', name: 'Ada Mensah' },
  { id: 'jon', colour: 'aqua', name: 'Jon Okafor' },
] as const

export default function EditableItemAnyControl() {
  // The avatars follow the names as you type them.
  const [names, setNames] = useState<string[]>(PEOPLE.map(({ name }) => name))
  return (
    <div className="grid grid-cols-2 gap-x-[40px]">
      <div className="flex flex-col gap-[6px]">
        {TYPES.map(({ icon, text }) => (
          <EditableItem
            key={text}
            label={`Interview type: ${text}`}
            control={<Icon name={icon} />}
            defaultValue={text}
          />
        ))}
        <EditableItemAdd control={<Icon name="plus-outline" />}>Add type</EditableItemAdd>
      </div>
      <div className="flex flex-col gap-[6px]">
        {PEOPLE.map(({ id, colour }, index) => {
          const name = names[index] ?? ''
          const initials = getInitials(name)
          return (
            <EditableItem
              key={id}
              label={`Interviewer ${index + 1}`}
              control={
                <span className="flex size-[24px] items-center justify-center">
                  <Avatar
                    size={20}
                    type={initials ? 'initials' : 'icon'}
                    text={initials}
                    colour={colour}
                    aria-hidden
                  />
                </span>
              }
              placeholder="Name"
              value={name}
              onChange={(event) =>
                setNames((current) =>
                  current.map((value, i) => (i === index ? event.target.value : value)),
                )
              }
            />
          )
        })}
      </div>
    </div>
  )
}
