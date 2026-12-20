import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { Modal } from '../modal/modal'

/** A parent that passes a new onClose on every render, as inline arrows do. */
function Form({ onClosed }: { onClosed: () => void }): React.ReactElement {
  const [name, setName] = useState('')
  return (
    <Modal open title="Rename" onClose={() => onClosed()}>
      <input aria-label="Name" value={name} onChange={(event) => setName(event.target.value)} />
      <button type="button">Save</button>
    </Modal>
  )
}

afterEach(cleanup)

describe('Modal focus', () => {
  it('typing in a field keeps focus there when the parent re-renders', () => {
    render(<Form onClosed={() => {}} />)
    const input = screen.getByLabelText('Name')
    input.focus()
    fireEvent.change(input, { target: { value: 'A' } })
    fireEvent.change(input, { target: { value: 'An' } })
    expect(document.activeElement).toBe(input)
  })

  it('Escape still calls the latest onClose', () => {
    let closed = 0
    render(<Form onClosed={() => (closed += 1)} />)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'A' } })
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(closed).toBe(1)
  })

  it('Shift+Tab from the dialog itself goes to its last control, not the page behind', () => {
    render(<Form onClosed={() => {}} />)
    const dialog = screen.getByRole('dialog')
    expect(document.activeElement).toBe(dialog)
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Save' }))
  })
})
