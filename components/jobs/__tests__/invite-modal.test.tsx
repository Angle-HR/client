// "Invite a new team member" on the jobs page (Figma 10910:443955, 10910:445278).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { InviteModal } from '@/components/jobs/create/permission-modals'
import { AssignJobsModal } from '@/components/jobs/job-modals'

function open() {
  const onSend = vi.fn()
  render(
    <InviteModal
      title="Invite a new team member"
      person={null}
      sending={false}
      onSend={onSend}
      onClose={vi.fn()}
    />,
  )
  return onSend
}

const field = () => screen.getByRole('textbox', { name: 'Email address' })
const send = () => screen.getByRole('button', { name: 'Send Invite' })

afterEach(cleanup)

describe('Invite a new team member', () => {
  it('opens on the email field, with no level chosen and Send off', () => {
    open()
    expect(screen.getByRole('dialog', { name: 'Invite a new team member' })).toBeTruthy()
    expect(field()).toHaveFocus()
    expect(screen.getAllByRole('radio').every((r) => !(r as HTMLInputElement).checked)).toBe(true)
    expect(send()).toBeDisabled()
  })

  it('sends the valid addresses at the chosen level, and marks the invalid one', () => {
    const onSend = open()
    fireEvent.change(field(), { target: { value: 'sam@example.test, segun3.com,' } })
    expect(screen.getByText('Please provide a valid email address')).toBeTruthy()
    expect(send()).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: /Manage/ }))
    fireEvent.click(send())
    expect(onSend).toHaveBeenCalledWith(['sam@example.test'], 'manage')
  })
})

describe('Assign Job to…', () => {
  it('keeps what was picked while the invite modal is in its place', () => {
    const alice = { id: 'u-alice', name: 'Alice', colour: 'green' as const }
    const modal = (hidden: boolean) => (
      <AssignJobsModal
        me={{ id: 'u-me', name: 'Jerry', colour: 'blue' }}
        people={[alice]}
        current={[]}
        onSave={vi.fn()}
        onInvite={vi.fn()}
        hidden={hidden}
        onClose={vi.fn()}
      />
    )
    const view = render(modal(false))
    fireEvent.click(screen.getByRole('radio', { name: 'Assign to others…' }))
    view.rerender(modal(true))
    expect(screen.queryByRole('dialog')).toBeNull()
    view.rerender(modal(false))
    expect(screen.getByRole('radio', { name: 'Assign to others…' })).toBeChecked()
  })
})
