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
  it('asks before deleting a question, and Cancel keeps it', () => {
    render(<Harness />)
    const [first] = order()
    fireEvent.click(screen.getByRole('button', { name: `Delete ${first}` }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/Are you sure you want to delete/)).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(order()).toContain(first)

    fireEvent.click(screen.getByRole('button', { name: `Delete ${first}` }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    expect(order()).not.toContain(first)
    expect(screen.getByText('Question deleted')).toBeTruthy()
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
})
