import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { ApplicationFormBuilder } from '@/components/jobs/create/application-form-builder'
import { defaultApplicationForm } from '@/lib/jobs/application-form'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/dashboard/jobs/new/application',
}))

function Harness() {
  const [form, setForm] = useState(defaultApplicationForm)
  return (
    <ApplicationFormBuilder
      backHref="/dashboard/jobs/new"
      form={form}
      onFormChange={setForm}
      onSave={() => {}}
      saveDisabled={false}
      onBack={() => {}}
    />
  )
}

const order = () =>
  screen
    .getAllByRole('button', { name: /^Reorder / })
    .map((button) => button.getAttribute('aria-label')!.replace('Reorder ', ''))

describe('ApplicationFormBuilder questions', () => {
  it('asks before removing a question, and Cancel keeps it', () => {
    render(<Harness />)
    const [first] = order()
    fireEvent.click(screen.getByRole('button', { name: `Remove ${first}` }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/Are you sure you want to remove/)).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(order()).toContain(first)

    fireEvent.click(screen.getByRole('button', { name: `Remove ${first}` }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }))
    expect(order()).not.toContain(first)
    expect(screen.getByText('Question removed')).toBeTruthy()
  })

  it('moves a question within its section with the arrow keys on its grip', () => {
    render(<Harness />)
    const before = order()
    // The Profile section's first two movable rows.
    const a = before.indexOf('CV / Resume')
    const b = before.indexOf('Socials - LinkedIn / Twitter')
    expect(b).toBe(a + 1)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reorder CV / Resume' }), {
      key: 'ArrowDown',
    })
    const after = order()
    expect(after.indexOf('CV / Resume')).toBe(b)
    expect(after.indexOf('Socials - LinkedIn / Twitter')).toBe(a)
  })

  it('typing a letter in the open type list goes to that type, and Enter picks it', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Edit Location' }))
    const editor = document.querySelector<HTMLElement>('[data-question-editor]')!
    fireEvent.click(within(editor).getByRole('button', { name: /Short text Field/ }))
    const list = within(editor).getByRole('listbox', { name: 'Question type' })
    expect(list).toHaveFocus()
    fireEvent.keyDown(list, { key: 'm' })
    expect(within(list).getByRole('option', { name: 'Multiple choice' })).toHaveAttribute(
      'data-active',
    )
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(within(editor).queryByRole('listbox', { name: 'Question type' })).toBeNull()
    expect(within(editor).getByRole('button', { name: /Multiple choice/ })).toHaveFocus()
  })

  it('opens a question into the editor on click; Save keeps the change, Escape drops it', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Edit Location' }))
    const editor = document.querySelector<HTMLElement>('[data-question-editor]')!
    expect(editor).toBeTruthy()
    // Figma 9270:376285: the type Button, the question fields, Save, Delete and Required.
    expect(within(editor).getByRole('button', { name: /Short text Field/ })).toBeTruthy()
    const question = within(editor).getByPlaceholderText('Question') as HTMLInputElement
    expect(question.value).toBe('Location')
    expect(within(editor).getByRole('switch', { name: 'Required' })).toBeTruthy()

    fireEvent.change(question, { target: { value: 'Location (city)' } })
    fireEvent.click(within(editor).getByRole('button', { name: /^Save/ }))
    expect(document.querySelector('[data-question-editor]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Edit Location (city)' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Edit Location (city)' }))
    const again = document.querySelector<HTMLElement>('[data-question-editor]')!
    fireEvent.change(within(again).getByPlaceholderText('Question'), {
      target: { value: 'Throw away' },
    })
    fireEvent.keyDown(within(again).getByPlaceholderText('Question'), { key: 'Escape' })
    expect(document.querySelector('[data-question-editor]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Edit Location (city)' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit Throw away' })).toBeNull()
  })

  it("doesn't open on the row's toggle or trash, and locked rows don't open at all", () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('switch', { name: 'Required: Location' }))
    expect(document.querySelector('[data-question-editor]')).toBeNull()
    expect(screen.getByRole('switch', { name: 'Required: Location' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.queryByRole('button', { name: 'Edit Full name' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit Email address' })).toBeNull()
  })

  it('opens a choice question with no options on two empty ones', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Edit Right to work' }))
    const editor = document.querySelector<HTMLElement>('[data-question-editor]')!
    expect(within(editor).getByPlaceholderText('1st Option')).toBeTruthy()
    expect(within(editor).getByPlaceholderText('2nd Option')).toBeTruthy()
  })
})
