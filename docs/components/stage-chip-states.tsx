// Every kind of stage, drawn from the chip's own table (STAGE_GLYPH): the chip,
// and the icon the Move to menus use.
import { STAGE_GLYPH, StageAvatar, StageChip } from '@/components/applications/stage-chip'

import { StateTable } from './state-table'

import type { StageChipKind } from '@/lib/applications/stages'

const KINDS = Object.keys(STAGE_GLYPH) as StageChipKind[]
const nameOf = (kind: string) => kind.charAt(0).toUpperCase() + kind.slice(1).replace('_', ' ')

function StageChipStates() {
  return (
    <StateTable
      columns={['Chip', 'In Move to menus', 'Colour']}
      rows={KINDS.map((kind) => ({
        label: kind,
        cells: [
          <StageChip key="chip" kind={kind} name={nameOf(kind)} />,
          // An offer that has gone isn't a stage to move to.
          kind === 'offer_sent' ? '–' : <StageAvatar key="menu" kind={kind} menu />,
          <span key="tint" className="body-l-regular text-text-secondary">
            {nameOf(STAGE_GLYPH[kind].tint)}
          </span>,
        ],
      }))}
      caption="Only Interview has a different icon in the menus."
    />
  )
}

export { StageChipStates }
