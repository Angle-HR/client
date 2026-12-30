import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { VariablesMenu } from '@/components/applications/email-menus'

afterEach(cleanup)

// The groups' lists open beside the menu on hover (the user's call, 29 Dec).
describe('Add variable: groups open on hover', () => {
  it('pointing at a group opens its list beside the menu, and picking from it inserts', () => {
    const onPick = vi.fn()
    render(<VariablesMenu onPick={onPick} />)
    const row = screen.getByRole('option', { name: /Candidate Name/ })
    fireEvent.pointerMove(row, { pointerType: 'mouse', clientX: 10, clientY: 10 })
    const list = screen.getByRole('listbox', { name: 'Candidate Name' })
    fireEvent.click(screen.getByRole('option', { name: 'First name' }))
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(list).toBeTruthy()
  })

  it('moving to a row without a list closes it', () => {
    render(<VariablesMenu onPick={() => {}} />)
    fireEvent.pointerMove(screen.getByRole('option', { name: /Candidate Name/ }), {
      pointerType: 'mouse',
    })
    fireEvent.pointerMove(screen.getByRole('option', { name: /Job title/ }), {
      pointerType: 'mouse',
    })
    expect(screen.queryByRole('listbox', { name: 'Candidate Name' })).toBeNull()
  })
})
