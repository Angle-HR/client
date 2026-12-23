// Every kind of stage, drawn from the chip's own table (STAGE_GLYPH): the chip,
// and the icon the Move to menus use.
import { STAGE_GLYPH, StageAvatar, StageChip } from '@/components/applications/stage-chip'

import { StateTable } from './state-table'

import type { StageKind } from '@/lib/applications/pipeline'

const KINDS = Object.keys(STAGE_GLYPH) as StageKind[]
const nameOf = (kind: string) => kind.charAt(0).toUpperCase() + kind.slice(1)

function StageChipStates() {
  return (
    <StateTable
      columns={['Chip', 'In Move to menus', 'Colour']}
      rows={KINDS.map((kind) => ({
        label: kind,
        cells: [
          <StageChip key="chip" kind={kind} name={nameOf(kind)} />,
          <StageAvatar key="menu" kind={kind} menu />,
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
