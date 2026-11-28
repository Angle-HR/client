'use client'

// States grid for the rich text field. The states are the text area's
// (textarea.figma.ts); each cell is the real component with its state pinned.
import { RichTextField } from '@/components/ui/rich-text-input/rich-text-field'
import { TEXTAREA_STATES, type TextareaState } from '@/components/ui/textarea/textarea.figma'

import { StateTable } from './state-table'

const STATES = Object.keys(TEXTAREA_STATES) as TextareaState[]
const EMPTY: TextareaState[] = ['placeholder', 'hover', 'disabled']
const SAMPLE =
  '<h2>Job Creation Record</h2><p>Job ID: JOB-20260426-001<br>Status: Open</p><h2>Role Details</h2><ol><li>Title: Software Engineer</li><li>Location: London, UK</li></ol>'

function RichTextStates() {
  return (
    <StateTable
      columns={['field']}
      rows={STATES.map((state) => ({
        label: state,
        cells: [
          <RichTextField
            key={state}
            aria-label={`Rich text, ${state}`}
            state={state}
            defaultValue={EMPTY.includes(state) ? '' : SAMPLE}
            disabled={state === 'disabled'}
            readOnly
            className="w-[340px]"
          />,
        ],
      }))}
      caption="Every field state, as in Figma. Hover, focus and selected are pinned; hover over or click the fields above to see them for real. Only the empty field hovers."
    />
  )
}

export { RichTextStates }
