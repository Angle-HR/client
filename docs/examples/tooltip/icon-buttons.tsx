import { IconButton } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons'

const actions = [
  { label: 'Edit', icon: 'pencil-edit-outline' },
  { label: 'Duplicate', icon: 'copy' },
  { label: 'Copy link', icon: 'link-outline' },
  { label: 'Archive', icon: 'archive-box-outline' },
]

export default function TooltipIconButtons() {
  return (
    // Room above the row for the tooltips.
    <div role="toolbar" aria-label="Job actions" className="flex gap-[4px] pt-[32px]">
      {actions.map(({ label, icon }) => (
        <IconButton
          key={label}
          variant="secondary"
          aria-label={label}
          tooltip={label}
          icon={<MaskIcon src={`/dashboard/icons/${icon}.svg`} size={14} />}
        />
      ))}
    </div>
  )
}
