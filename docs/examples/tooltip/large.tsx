import { Tooltip } from '@/components/ui/tooltip'

export default function TooltipLarge() {
  return (
    <div className="flex flex-wrap items-start gap-[24px] pt-[8px]">
      <Tooltip size="large" direction="top" subText="Moved out of the pipeline">
        Archived on 28 Nov
      </Tooltip>
      {/* A title longer than the sub-text wraps to its width, as in Figma. */}
      <Tooltip size="large" direction="left" subText="Shared with 3 interviewers">
        Interview kit for the final round, with scorecards
      </Tooltip>
    </div>
  )
}
