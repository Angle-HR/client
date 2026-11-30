import {
  EditableItem,
  EditableItemAdd,
  type EditableItemControl,
} from '@/components/ui/editable-item'

// Each control Figma swaps in, as the question types use them: Single choice
// (radio), Multiple choice (15px checkbox), Checkbox (18px, no padding) and
// Dropdown.
const ROWS: { control: EditableItemControl; padded: boolean; name: string }[] = [
  { control: 'radio', padded: true, name: 'Single choice' },
  { control: 'checkbox', padded: true, name: 'Multiple choice' },
  { control: 'checkbox-large', padded: false, name: 'Checkbox' },
  { control: 'dropdown', padded: true, name: 'Dropdown' },
]

export default function EditableItemControls() {
  return (
    <div className="grid grid-cols-2 gap-x-[40px] gap-y-[24px]">
      {ROWS.map(({ control, padded, name }) => (
        <div key={control} className="flex flex-col gap-[6px]">
          <EditableItem
            label={`${name}, option 1`}
            control={control}
            padded={padded}
            defaultValue="1st Option"
          />
          <EditableItemAdd control={control} padded={padded} />
        </div>
      ))}
    </div>
  )
}
