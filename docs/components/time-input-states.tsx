'use client'

// States grid for the time input, drawn from time-input.figma.ts. Each cell is
// the real component; hover and focus are pinned with Figma's tokens.
import { EMPTY_TIME, TimeInput, type TimeParts } from '@/components/ui/input/time-input'
import { TIME_LAYOUT } from '@/components/ui/input/time-input.figma'

import { StateTable } from './state-table'

const STATES = ['placeholder', 'hover', 'focus', 'filled', 'error', 'disabled'] as const
const FILLED: TimeParts = { hour: '11', minute: '30', period: 'AM' }

const PIN: Partial<Record<(typeof STATES)[number], string>> = {
  hover: '[&_[role=group]]:bg-bg-input-hover! [&_[role=group]]:border-border-input-hover!',
  focus: '[&_[role=group]]:bg-bg-input-focus! [&_[role=group]]:border-border-input-focus!',
}

function TimeInputStates() {
  return (
    <StateTable
      columns={[`${TIME_LAYOUT.height}px`]}
      rows={STATES.map((state) => ({
        label: state,
        cells: [
          <TimeInput
            key={state}
            label={`${state}`}
            value={state === 'placeholder' || state === 'hover' ? EMPTY_TIME : FILLED}
            onChange={() => {}}
            errorText={state === 'error' ? 'Pick a later time' : undefined}
            disabled={state === 'disabled'}
            className={`w-[128px] ${PIN[state] ?? ''}`}
          />,
        ],
      }))}
      caption="Every state, as in Figma. Hover and focus are pinned here; hover over or type in the example above to see them for real."
    />
  )
}

export { TimeInputStates }
