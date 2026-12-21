import { MaskIcon } from '@/components/ui/icons'
import { HoverTooltip } from '@/components/ui/tooltip'

const marks = [
  { label: 'Starred', icon: 'star-solid', tint: 'text-text-tags-fuchsia' },
  { label: 'Following', icon: 'user-check-solid', tint: 'text-text-tags-blue' },
]

// A candidate row's name and its 10px marks, as in the candidates table.
export default function TooltipHoverMarks() {
  return (
    // Room above the row for the tooltips.
    <div className="flex items-center gap-[4px] pt-[32px] text-body-s text-text-primary">
      <span>Jordan Wright</span>
      {marks.map(({ label, icon, tint }) => (
        <HoverTooltip key={label} label={label} className="shrink-0">
          <span role="img" aria-label={label} tabIndex={0} className={`inline-flex ${tint}`}>
            <MaskIcon src={`/dashboard/icons/${icon}.svg`} size={10} />
          </span>
        </HoverTooltip>
      ))}
    </div>
  )
}
