import { ChoiceItem } from '@/components/ui/editable-item'

export default function ChoiceItemExample() {
  return (
    <div className="grid grid-cols-2 gap-x-[40px]">
      {(['radio', 'checkbox'] as const).map((type) => (
        <div key={type} className="flex flex-col gap-[6px]">
          {['Option 1', 'Option 2', 'Option 3'].map((label) => (
            <ChoiceItem key={label} type={type} name={`choice-${type}`} label={label} />
          ))}
        </div>
      ))}
    </div>
  )
}
