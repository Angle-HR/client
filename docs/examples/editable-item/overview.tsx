'use client'

import { useState } from 'react'

import { EditableItem, EditableItemAdd, EditableItemList } from '@/components/ui/editable-item'

interface Option {
  id: number
  text: string
}

/** "1st Option", "2nd Option": Figma's placeholders, by position. */
function ordinal(n: number) {
  const tens = n % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th')
  return `${n}${suffix} Option`
}

/** Moves the item at `from` to `to`. */
function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item as T)
  return next
}

// A single-choice question's options as it's being built, as in Figma's Form
// blocks: rename in place, drag a grip (or focus it and press ↑ ↓) to
// reorder, and "Add Option" for another.
export default function EditableItemOverview() {
  const [options, setOptions] = useState<Option[]>([
    { id: 1, text: 'Full-time' },
    { id: 2, text: 'Part-time' },
    { id: 3, text: 'Contract' },
  ])

  return (
    <div className="flex flex-col gap-[6px]">
      <EditableItemList
        items={options}
        getKey={(option) => String(option.id)}
        onMove={(from, to) => setOptions((current) => move(current, from, to))}
      >
        {(option, index, { handle, dragging }) => (
          <EditableItem
            label={`Option ${index + 1}`}
            value={option.text}
            placeholder={ordinal(index + 1)}
            onChange={(event) =>
              setOptions((current) =>
                current.map((item) =>
                  item.id === option.id ? { ...item, text: event.target.value } : item,
                ),
              )
            }
            // While it's held, the row shows Figma's Hover look.
            state={dragging ? 'hover' : undefined}
            handle={{ ...handle, 'aria-label': `Move option ${index + 1}` }}
          />
        )}
      </EditableItemList>
      <EditableItemAdd
        onClick={() =>
          setOptions((current) => [
            ...current,
            { id: Math.max(0, ...current.map((option) => option.id)) + 1, text: '' },
          ])
        }
      />
    </div>
  )
}
