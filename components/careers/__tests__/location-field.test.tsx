import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LocationField } from '../location-field'

function Field() {
  const [value, setValue] = useState('')
  return <LocationField id="loc" value={value} onChange={setValue} />
}

describe('LocationField', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  async function typeInto(text: string) {
    fireEvent.change(screen.getByRole('combobox'), { target: { value: text } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })
  }

  it('suggests places as the candidate types, and fills the pick', async () => {
    render(<Field />)
    await typeInto('Lon')
    const options = screen.getAllByRole('option').map((option) => option.textContent)
    expect(options).toContain('London, United Kingdom')
    expect(options).not.toContain('St. Pierre & Miquelon')
    fireEvent.click(screen.getByRole('option', { name: 'London, United Kingdom' }))
    expect(screen.getByRole('combobox')).toHaveValue('London, United Kingdom')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('keeps what was typed when nothing is picked, and picks with the keyboard', async () => {
    render(<Field />)
    await typeInto('Lag')
    const input = screen.getByRole('combobox')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input).toHaveValue('Lagos, Nigeria')
  })
})
