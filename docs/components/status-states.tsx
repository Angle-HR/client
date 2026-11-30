// Every Status variant in Figma (status.figma.ts): each status in Medium,
// Medium with the subtext, and Small.
import { Status } from '@/components/ui/status'
import { STATUS_KINDS, type StatusKind } from '@/components/ui/status/status.figma'

import { StateTable } from './state-table'

const KINDS = Object.keys(STATUS_KINDS) as StatusKind[]

function StatusStates() {
  return (
    <StateTable
      columns={['Medium', 'Medium, with subtext', 'Small']}
      rows={KINDS.map((kind) => ({
        label: STATUS_KINDS[kind].figma,
        cells: [
          <Status key="m" status={kind}>
            Status
          </Status>,
          <Status key="s" status={kind} subtext={['sdsdsd']}>
            Status
          </Status>,
          <Status key="sm" status={kind} size="small">
            Status
          </Status>,
        ],
      }))}
      caption={<>Figma has no Small with a subtext. The sample text is Figma&rsquo;s.</>}
    />
  )
}

export { StatusStates }
