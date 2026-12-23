import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EditableItem, EditableItemList } from '../editable-item'

// Rows are 32px tall, 6px apart (Figma's Form blocks), so each slot is 38px.
const ROW = 32
const SLOT = 38

function List({
  onMove = () => {},
  dropIndicator = false,
}: {
  onMove?: (from: number, to: number) => void
  dropIndicator?: boolean
}) {
  const [items, setItems] = useState(['Full-time', 'Part-time', 'Contract'])
  return (
    <EditableItemList
      items={items}
      getKey={(item) => item}
      dropIndicator={dropIndicator}
      onMove={(from, to) => {
        onMove(from, to)
        setItems((current) => {
          const next = [...current]
          const [item] = next.splice(from, 1)
          next.splice(to, 0, item!)
          return next
        })
      }}
    >
      {(item, index, { handle, dragging }) => (
        <EditableItem
          label={`Option ${index + 1}`}
          defaultValue={item}
          state={dragging ? 'hover' : undefined}
          handle={{ ...handle, 'aria-label': `Move option ${index + 1}` }}
        />
      )}
    </EditableItemList>
  )
}

const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[data-reorder-row]'))
const grips = () => screen.getAllByRole('button', { name: /^Move option/ })
const values = () =>
  rows().map((row) => row.querySelector<HTMLInputElement>('input[type="text"]')!.value)

/** Lays the rows out as the browser would: each at its slot. */
function layout() {
  rows().forEach((row, i) => {
    row.getBoundingClientRect = () =>
      ({
        top: i * SLOT,
        bottom: i * SLOT + ROW,
        height: ROW,
        left: 0,
        right: 100,
        width: 100,
      }) as DOMRect
  })
}

function reducedMotion(matches: boolean) {
  window.matchMedia = ((query: string) => ({ matches, media: query })) as typeof window.matchMedia
}

const pointer = (y: number, extra: object = {}) => ({
  clientY: y,
  clientX: 0,
  pointerId: 1,
  button: 0,
  ...extra,
})

beforeEach(() => reducedMotion(true))
afterEach(() => vi.useRealTimers())

describe('EditableItemList: the grip', () => {
  it('is described, takes the pointer from the browser, and is marked for the list', () => {
    render(<List />)
    const grip = grips()[0]!
    const hint = document.getElementById(grip.getAttribute('aria-describedby')!)
    expect(hint?.textContent).toMatch(/drag, or press the up and down arrow keys/i)
    expect(grip.style.touchAction).toBe('none')
    expect(grip.hasAttribute('data-reorder-handle')).toBe(true)
  })

  it('rows are 6px apart, as in Figma’s Form blocks', () => {
    render(<List />)
    expect(rows()[0]!.parentElement!.className).toContain('gap-[6px]')
  })
})

describe('EditableItemList: keyboard', () => {
  it('↓ moves the row down at once, keeps focus on its grip, and says where it went', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    grips()[0]!.focus()
    fireEvent.keyDown(grips()[0]!, { key: 'ArrowDown' })
    expect(onMove).toHaveBeenCalledWith(0, 1)
    expect(values()).toEqual(['Part-time', 'Full-time', 'Contract'])
    expect(document.activeElement).toBe(grips()[1])
    expect(screen.getByRole('status').textContent).toBe('Moved to position 2 of 3.')
    // No motion for a keyboard move.
    expect(
      rows().every((row) => row.getAttribute('style') === null || row.style.transform === ''),
    ).toBe(true)
  })

  it('↑ on the first row and ↓ on the last do nothing', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    fireEvent.keyDown(grips()[0]!, { key: 'ArrowUp' })
    fireEvent.keyDown(grips()[2]!, { key: 'ArrowDown' })
    expect(onMove).not.toHaveBeenCalled()
  })

  it('keys in a label field don’t move anything', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Option 1' }), { key: 'ArrowDown' })
    expect(onMove).not.toHaveBeenCalled()
  })
})

describe('EditableItemList: dragging', () => {
  it('the row follows the pointer 1:1, the rows it passes slide out of its way, and it drops there', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    const [row0, row1, row2] = rows() as [HTMLElement, HTMLElement, HTMLElement]
    fireEvent.pointerDown(grips()[0]!, pointer(16))
    // Held: Figma's Hover look, above the others.
    expect(row0.querySelector<HTMLElement>('[data-part="box"]')!.dataset.state).toBe('hover')
    expect(row0.style.zIndex).toBe('1')
    expect(row0.style.transition).toBe('none')

    fireEvent.pointerMove(grips()[0]!, pointer(16 + 15))
    expect(row0.style.transform).toBe('translateY(15px)')
    expect(row1.style.transform).toBe('')

    // Past the next row's middle: that row moves up a slot.
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 60))
    expect(row0.style.transform).toBe('translateY(60px)')
    expect(row1.style.transform).toBe(`translateY(-${SLOT}px)`)
    expect(row2.style.transform).toBe('')

    // Past the last row it moves a fifth as far.
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 140))
    const max = 2 * SLOT
    expect(row0.style.transform).toBe(`translateY(${max + (140 - max) * 0.2}px)`)
    expect(row2.style.transform).toBe(`translateY(-${SLOT}px)`)

    fireEvent.pointerUp(grips()[0]!, pointer(16 + 140))
    expect(onMove).toHaveBeenCalledWith(0, 2)
    expect(values()).toEqual(['Part-time', 'Contract', 'Full-time'])
    // Back in the flow, nothing left on the rows.
    for (const row of rows()) {
      expect(row.style.transform).toBe('')
      expect(row.style.transition).toBe('')
      expect(row.style.zIndex).toBe('')
    }
    expect(document.activeElement).toBe(grips()[2])
    expect(screen.getByRole('status').textContent).toBe('Moved to position 3 of 3.')
  })

  it('moves up too', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    fireEvent.pointerDown(grips()[2]!, pointer(2 * SLOT + 16))
    fireEvent.pointerMove(grips()[2]!, pointer(2 * SLOT + 16 - 50))
    expect(rows()[1]!.style.transform).toBe(`translateY(${SLOT}px)`)
    expect(rows()[0]!.style.transform).toBe('')
    fireEvent.pointerUp(grips()[2]!, pointer(2 * SLOT + 16 - 50))
    expect(onMove).toHaveBeenCalledWith(2, 1)
  })

  it('a small nudge drops it back where it was', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    fireEvent.pointerDown(grips()[1]!, pointer(SLOT + 16))
    fireEvent.pointerMove(grips()[1]!, pointer(SLOT + 16 + 10))
    fireEvent.pointerUp(grips()[1]!, pointer(SLOT + 16 + 10))
    expect(onMove).not.toHaveBeenCalled()
    expect(rows()[1]!.style.transform).toBe('')
  })

  it('Escape or a cancelled pointer puts the row back', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    fireEvent.pointerDown(grips()[0]!, pointer(16))
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 60))
    fireEvent.keyDown(grips()[0]!, { key: 'Escape' })
    expect(onMove).not.toHaveBeenCalled()
    expect(rows().map((row) => row.style.transform)).toEqual(['', '', ''])

    fireEvent.pointerDown(grips()[0]!, pointer(16))
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 60))
    fireEvent.pointerCancel(grips()[0]!, pointer(16 + 60))
    expect(onMove).not.toHaveBeenCalled()
    expect(values()).toEqual(['Full-time', 'Part-time', 'Contract'])
  })

  it('only the grip starts a drag, with the main button, one pointer at a time', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    // The label field.
    fireEvent.pointerDown(screen.getByRole('textbox', { name: 'Option 1' }), pointer(16))
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 60))
    expect(rows()[0]!.style.transform).toBe('')
    // The right button.
    fireEvent.pointerDown(grips()[0]!, pointer(16, { button: 2 }))
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 60))
    expect(rows()[0]!.style.transform).toBe('')
    // A second finger is ignored while the first drags.
    fireEvent.pointerDown(grips()[0]!, pointer(16))
    fireEvent.pointerDown(grips()[1]!, pointer(SLOT + 16, { pointerId: 2 }))
    fireEvent.pointerMove(grips()[1]!, pointer(SLOT + 16 + 60, { pointerId: 2 }))
    expect(rows()[1]!.style.transform).toBe('')
    fireEvent.pointerUp(grips()[0]!, pointer(16))
    expect(onMove).not.toHaveBeenCalled()
  })

  it('with motion on, the row glides into its slot in 200ms before the list reorders', () => {
    reducedMotion(false)
    vi.useFakeTimers()
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    const row0 = rows()[0]!
    fireEvent.pointerDown(grips()[0]!, pointer(16))
    // The others slide; the held row doesn't lag behind the pointer.
    expect(rows()[1]!.style.transition).toBe('transform 200ms var(--ease-out-strong)')
    expect(row0.style.transition).toBe('none')
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 50))
    fireEvent.pointerUp(grips()[0]!, pointer(16 + 50))
    expect(row0.style.transition).toBe('transform 200ms var(--ease-out-strong)')
    expect(row0.style.transform).toBe(`translateY(${SLOT}px)`)
    expect(onMove).not.toHaveBeenCalled()
    // A colour fading inside the row ends too, long before the glide does.
    act(() => {
      fireEvent.transitionEnd(grips()[0]!)
    })
    expect(onMove).not.toHaveBeenCalled()
    expect(row0.style.transform).toBe(`translateY(${SLOT}px)`)
    act(() => {
      fireEvent.transitionEnd(row0)
    })
    expect(onMove).toHaveBeenCalledWith(0, 1)
    expect(row0.style.transform).toBe('')
  })

  it('with motion on, it still finishes if the transition never ends', () => {
    reducedMotion(false)
    vi.useFakeTimers()
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    fireEvent.pointerDown(grips()[0]!, pointer(16))
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 50))
    fireEvent.pointerUp(grips()[0]!, pointer(16 + 50))
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(onMove).toHaveBeenCalledWith(0, 1)
  })

  it('a row still gliding into place can be grabbed again, from where it is', () => {
    reducedMotion(false)
    vi.useFakeTimers()
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    const row0 = rows()[0]!
    fireEvent.pointerDown(grips()[0]!, pointer(16))
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 50))
    fireEvent.pointerUp(grips()[0]!, pointer(16 + 50))
    expect(row0.style.transform).toBe(`translateY(${SLOT}px)`)
    // Partway through the glide the row is drawn 20px down; once the list
    // has reordered it sits in the second slot.
    rows().forEach((row) => {
      row.getBoundingClientRect = () => {
        const i = rows().indexOf(row)
        const top = row === row0 && i === 0 ? 20 : i * SLOT
        return { top, bottom: top + ROW, height: ROW, left: 0, right: 100, width: 100 } as DOMRect
      }
    })
    const grip = row0.querySelector<HTMLElement>('[data-reorder-handle]')!
    // The glide ends the moment the pointer goes down: the list reorders...
    fireEvent.pointerDown(grip, pointer(36))
    expect(onMove).toHaveBeenCalledWith(0, 1)
    // ...and the row is held from where it was drawn, 18px above its new slot.
    expect(rows()[1]).toBe(row0)
    expect(row0.style.transition).toBe('none')
    expect(row0.style.transform).toBe('translateY(-18px)')
    fireEvent.pointerMove(grip, pointer(36 + 10))
    expect(row0.style.transform).toBe('translateY(-8px)')
    fireEvent.pointerUp(grip, pointer(36 + 10))
  })

  it('an arrow key during the glide moves the row at once, not after it', () => {
    reducedMotion(false)
    vi.useFakeTimers()
    const onMove = vi.fn()
    render(<List onMove={onMove} />)
    layout()
    fireEvent.pointerDown(grips()[0]!, pointer(16))
    fireEvent.pointerMove(grips()[0]!, pointer(16 + 50))
    fireEvent.pointerUp(grips()[0]!, pointer(16 + 50))
    const grip = document.activeElement as HTMLElement
    fireEvent.keyDown(grip, { key: 'ArrowDown' })
    expect(onMove.mock.calls).toEqual([
      [0, 1],
      [1, 2],
    ])
    expect(values()).toEqual(['Part-time', 'Contract', 'Full-time'])
    expect(document.activeElement).toBe(grips()[2])
  })

  it('with reduced motion, the others jump rather than slide', () => {
    render(<List />)
    layout()
    fireEvent.pointerDown(grips()[0]!, pointer(16))
    expect(rows().map((row) => row.style.transition)).toEqual(['none', 'none', 'none'])
    fireEvent.pointerUp(grips()[0]!, pointer(16))
  })
})

describe('EditableItemList: drop line', () => {
  it('slides the passed row away and draws the line along the top of the opened space', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} dropIndicator />)
    layout()
    const list = rows()[0]!.parentElement!
    list.getBoundingClientRect = () => ({ top: 0 }) as DOMRect
    const line = list.querySelector<HTMLElement>(':scope > div[aria-hidden="true"]')!
    expect(line.style.opacity).toBe('0')

    fireEvent.pointerDown(grips()[0]!, pointer(10))
    // Past the middle of the second row: it would land second.
    fireEvent.pointerMove(grips()[0]!, pointer(10 + SLOT + 5))
    // The second row moves up into the first slot; the third stays.
    expect(rows()[1]!.style.transform).toBe(`translateY(-${SLOT}px)`)
    expect(rows()[2]!.style.transform).toBe('')
    expect(line.style.opacity).toBe('1')
    // The opened space is the second slot (top 38); jsdom reports no row gap, so the line sits on its edge.
    expect(line.style.transform).toBe(`translateY(${SLOT}px)`)

    fireEvent.pointerUp(grips()[0]!, pointer(10 + SLOT + 5))
    expect(onMove).toHaveBeenCalledWith(0, 1)
    expect(values()).toEqual(['Part-time', 'Full-time', 'Contract'])
    expect(line.style.opacity).toBe('0')
  })

  it('is not drawn without dropIndicator', () => {
    render(<List />)
    expect(rows()[0]!.parentElement!.querySelector(':scope > div[aria-hidden="true"]')).toBeNull()
  })
})
