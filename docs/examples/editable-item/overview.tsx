'use client'

import { useState, type KeyboardEvent } from 'react'

import { EditableItem, EditableItemAdd } from '@/components/ui/editable-item'

const PLACEHOLDERS = ['1st Option', '2nd Option']

/** Moves the item at `from` to `to`. */
function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item as T)
  return next
}

// A single-choice question's options as it's being built, as in Figma's Form
// blocks: rename in place, drag the grip (or use ↑ ↓ on it) to reorder, and
// "Add Option" for another.
export default function EditableItemOverview() {
  const [options, setOptions] = useState(['', ''])
  const [dragging, setDragging] = useState<number | null>(null)

  function onGripKey(event: KeyboardEvent, index: number) {
    const to = event.key === 'ArrowUp' ? index - 1 : event.key === 'ArrowDown' ? index + 1 : -1
    if (to < 0 || to >= options.length) return
    event.preventDefault()
    setOptions((current) => move(current, index, to))
    // Keep focus on the grip that moved.
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(`[data-grip="${to}"]`)?.focus(),
    )
  }

  return (
    <div className="flex flex-col gap-[6px]">
      {options.map((option, index) => (
        <div
          key={index}
          onDragOver={(event) => {
            if (dragging !== null) event.preventDefault()
          }}
          onDrop={() => {
            if (dragging !== null) setOptions((current) => move(current, dragging, index))
            setDragging(null)
          }}
          className={dragging === index ? 'opacity-50' : ''}
        >
          <EditableItem
            label={`Option ${index + 1}`}
            value={option}
            placeholder={PLACEHOLDERS[index] ?? 'Option'}
            onChange={(event) =>
              setOptions((current) =>
                current.map((item, at) => (at === index ? event.target.value : item)),
              )
            }
            handle={{
              'aria-label': `Move option ${index + 1}`,
              draggable: true,
              onDragStart: () => setDragging(index),
              onDragEnd: () => setDragging(null),
              onKeyDown: (event) => onGripKey(event, index),
              ...{ 'data-grip': index },
            }}
          />
        </div>
      ))}
      <EditableItemAdd onClick={() => setOptions((current) => [...current, ''])} />
    </div>
  )
}
