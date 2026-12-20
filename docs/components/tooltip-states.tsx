// Every Tool tip variant in Figma (tooltip.figma.ts), each the real component
// with Figma's own text.
import { Tooltip, type TooltipDirection } from '@/components/ui/tooltip'

import { StateTable } from './state-table'

const directions: TooltipDirection[] = ['left', 'right', 'top', 'down']

function TooltipStates() {
  return (
    <StateTable
      columns={['Left 👈', 'Right 👉', 'Top 👆', 'Down 👇']}
      rows={[
        {
          label: 'Small',
          cells: directions.map((direction) => (
            <Tooltip key={direction} direction={direction} role="none">
              Tooltips
            </Tooltip>
          )),
        },
        {
          label: 'Large',
          cells: directions.map((direction) => (
            <Tooltip
              key={direction}
              size="large"
              direction={direction}
              subText="Sub-Text"
              role="none"
            >
              Title
            </Tooltip>
          )),
        },
      ]}
      caption={<>Direction is the way the arrow points: at the thing the tooltip is about.</>}
    />
  )
}

export { TooltipStates }
