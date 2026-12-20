// Every Linear selection items variant in Figma (linear-selection-item.figma.ts),
// each the real component pinned to its state.
import { LinearSelectionItem } from '@/components/ui/linear-scale'

import { StateTable } from './state-table'

const item = { name: 'states', tabIndex: -1, readOnly: true } as const

function LinearScaleStates() {
  return (
    <StateTable
      columns={['Place-holder', 'Hover', 'Active/Pressed', 'Disabled']}
      rows={[
        {
          label: 'live = no',
          cells: [
            <LinearSelectionItem key="rest" state="rest" {...item}>
              2
            </LinearSelectionItem>,
            <LinearSelectionItem key="hover" state="hover" {...item}>
              2
            </LinearSelectionItem>,
            <LinearSelectionItem key="active" state="active" {...item}>
              2
            </LinearSelectionItem>,
            <LinearSelectionItem key="disabled" state="disabled" {...item}>
              2
            </LinearSelectionItem>,
          ],
        },
        {
          label: 'live = yes',
          cells: [
            <span key="rest" className="text-text-tertiary">
              —
            </span>,
            <span key="hover" className="text-text-tertiary">
              —
            </span>,
            <LinearSelectionItem key="active" state="active" live {...item}>
              2
            </LinearSelectionItem>,
            <span key="disabled" className="text-text-tertiary">
              —
            </span>,
          ],
        },
      ]}
      caption={
        <>
          States are pinned with <code>state</code>. Figma has live = yes only for Active/Pressed,
          and no design uses it or Disabled yet.
        </>
      }
    />
  )
}

export { LinearScaleStates }
