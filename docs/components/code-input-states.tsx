'use client'

// States grid for the code input, drawn from input-code.figma.ts. Each cell is
// the real component with its state pinned.
import { CodeField } from '@/components/ui/input-code/code-field'
import { CODE_FIELD_STATES, type CodeFieldState } from '@/components/ui/input-code/input-code.figma'

import { StateTable } from './state-table'

const STATES = Object.keys(CODE_FIELD_STATES) as CodeFieldState[]
const EMPTY: CodeFieldState[] = ['placeholder', 'hover', 'disabled']
const SAMPLE =
  '{\n  "job_id": "JOB-20260426-001",\n  "title": "Software Engineer",\n  "status": "open"\n}'

function CodeFieldStates() {
  return (
    <StateTable
      columns={['field']}
      rows={STATES.map((state) => ({
        label: state,
        cells: [
          <CodeField
            key={state}
            aria-label={`Code, ${state}`}
            state={state}
            defaultValue={EMPTY.includes(state) ? '' : SAMPLE}
            readOnly
            tabIndex={-1}
            className="w-[340px]"
          />,
        ],
      }))}
      caption="Every field state, as in Figma. Hover, focus and selected are pinned; hover over or click the fields above to see them for real. Only the empty field hovers."
    />
  )
}

export { CodeFieldStates }
