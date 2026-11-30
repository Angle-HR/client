// Every Editable-items variant in Figma (editable-item.figma.ts), each the
// real component pinned to its state, and both Dropdown items.
import { DropdownItem, EditableItem, EditableItemAdd } from '@/components/ui/editable-item'

import { StateTable } from './state-table'

import type { EditableItemState } from '@/components/ui/editable-item'

const grip = { 'aria-label': 'Move option', tabIndex: -1 }

// Columns are Figma's With Padding × Draggable; rows are its states.
const VARIANTS = [
  { name: 'Padding', padded: true, draggable: false },
  { name: 'Padding, grip', padded: true, draggable: true },
  { name: 'No padding', padded: false, draggable: false },
  { name: 'No padding, grip', padded: false, draggable: true },
]

function row(label: string, state: EditableItemState) {
  return {
    label,
    cells: VARIANTS.map(({ name, padded, draggable }) => (
      <EditableItem
        key={name}
        label="Option"
        defaultValue={state === 'active' ? 'Option|' : 'Option'}
        state={state}
        padded={padded}
        handle={draggable ? grip : undefined}
        tabIndex={-1}
        readOnly
      />
    )),
  }
}

function EditableItemStates() {
  return (
    <StateTable
      columns={VARIANTS.map((variant) => variant.name)}
      rows={[
        row('Rest', 'rest'),
        row('Hover', 'hover'),
        row('Active/Pressed', 'active'),
        {
          label: 'Disabled/Next',
          cells: VARIANTS.map(({ name, padded }) => (
            <EditableItemAdd key={name} padded={padded} tabIndex={-1}>
              Option
            </EditableItemAdd>
          )),
        },
      ]}
      caption={
        <>
          States are pinned with <code>state</code>; Active shows Figma&rsquo;s typing caret as
          text. Figma&rsquo;s set has no Active with both padding and the grip; its designs use a
          local copy that looks like this one. Disabled/Next has no grip.
        </>
      }
    />
  )
}

function DropdownItemStates() {
  return (
    <StateTable
      columns={['Disabled = no', 'Disabled = Yes']}
      rows={[
        {
          label: 'Dropdown item',
          cells: [
            <DropdownItem key="on">Text</DropdownItem>,
            <DropdownItem key="off" disabled>
              Text
            </DropdownItem>,
          ],
        },
      ]}
    />
  )
}

export { DropdownItemStates, EditableItemStates }
