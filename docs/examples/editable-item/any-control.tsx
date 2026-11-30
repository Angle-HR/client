import { Avatar } from '@/components/ui/avatar'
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
  { initials: 'AM', colour: 'purple', text: 'Ada Mensah' },
  { initials: 'JO', colour: 'aqua', text: 'Jon Okafor' },
] as const

export default function EditableItemAnyControl() {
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
        {PEOPLE.map(({ initials, colour, text }) => (
          <EditableItem
            key={text}
            label={`Interviewer: ${text}`}
            control={
              <span className="flex size-[24px] items-center justify-center">
                <Avatar size={20} text={initials} colour={colour} aria-hidden />
              </span>
            }
            defaultValue={text}
          />
        ))}
      </div>
    </div>
  )
}
