import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AddressVerificationModal } from '../address-verification-modal'

function Check({ onClose }: { onClose: () => void }): React.ReactElement {
  return (
    <AddressVerificationModal
      entered="1 High St"
      suggested="1 High Street, London"
      choice="suggested"
      onChoiceChange={() => {}}
      onSave={() => {}}
      onClose={() => onClose()}
    />
  )
}

afterEach(cleanup)

describe('address check', () => {
  it('keeps Tab inside, closes on Escape, and gives focus back', () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    let closed = 0
    const { unmount } = render(<Check onClose={() => (closed += 1)} />)

    const dialog = screen.getByRole('dialog', { name: 'Address verification' })
    expect(document.activeElement).toBe(dialog)
    const save = screen.getByRole('button', { name: 'Save and continue' })
    save.focus()
    fireEvent.keyDown(save, { key: 'Tab' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }))

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(closed).toBe(1)
    unmount()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })
})
