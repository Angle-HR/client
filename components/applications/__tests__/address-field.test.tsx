import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AddressField } from '@/components/applications/address-field'

import type { JobManager } from '@/lib/jobs/types'

const person = (id: string, name: string, email?: string): JobManager => ({
  id,
  name,
  email,
  colour: 'green',
})
const TEAM = [
  person('u1', 'Alice Morgan', 'alice@example.test'),
  person('u2', 'Bob Okafor', 'bob@example.test'),
  person('u3', 'Priya Alim', 'priya@example.test'),
  person('u4', 'Alan Noaddress'),
]

const onChange = vi.fn()
function Field() {
  const [addresses, setAddresses] = useState<string[]>([])
  return (
    <AddressField
      label="Cc"
      addresses={addresses}
      people={TEAM}
      taken={[...addresses, 'BOB@example.test']}
      onChange={(next) => {
        onChange(next)
        setAddresses(next)
      }}
    />
  )
}

const field = () => screen.getByRole('combobox', { name: 'Cc recipients' })
const type = (value: string) => fireEvent.change(field(), { target: { value } })
const names = () =>
  within(screen.getByRole('listbox', { name: 'Select a person' }))
    .getAllByRole('option')
    .map((row) => /\w+@example\.test/.exec(row.textContent)?.[0])

afterEach(cleanup)

describe('Cc and Bcc suggestions', () => {
  it('suggests teammates by first name, last name or address, once something is typed', () => {
    render(<Field />)
    fireEvent.focus(field())
    expect(screen.queryByRole('listbox')).toBeNull()
    type('al')
    expect(names()).toEqual(['alice@example.test', 'priya@example.test'])
    type('priya@')
    expect(names()).toEqual(['priya@example.test'])
  })

  it('leaves out anyone already on the email', () => {
    render(<Field />)
    type('bob')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('adds the one clicked, by name, keeping their address', () => {
    render(<Field />)
    type('ali')
    fireEvent.click(screen.getByRole('option', { name: /Alice/ }))
    expect(onChange).toHaveBeenLastCalledWith(['alice@example.test'])
    expect(screen.getByText('Alice Morgan')).toBeInTheDocument()
    expect(field()).toHaveValue('')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('moves with the arrows and adds with Enter', () => {
    render(<Field />)
    type('al')
    fireEvent.keyDown(field(), { key: 'ArrowDown' })
    expect(screen.getByRole('option', { name: /Priya/ })).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(onChange).toHaveBeenLastCalledWith(['priya@example.test'])
  })

  it('still takes any address typed in full', () => {
    render(<Field />)
    type('jo@elsewhere.test')
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(onChange).toHaveBeenLastCalledWith(['jo@elsewhere.test'])
    type('nobody')
    fireEvent.blur(field())
    expect(field()).toHaveAttribute('aria-invalid', 'true')
  })
})
