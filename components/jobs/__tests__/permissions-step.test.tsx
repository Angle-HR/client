import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { PermissionsStep, type PermissionsStepProps } from '../create/permissions-step'

const member = { userId: 'u-2', name: 'Alice Morgan', email: 'alice@example.test', role: 'viewer' }
const invite = { email: 'sam@example.test', level: 'review' as const }

function renderStep(props: Partial<PermissionsStepProps> = {}) {
  const handlers = {
    onChangeLevel: vi.fn(),
    onRevoke: vi.fn(),
    onChangeInviteLevel: vi.fn(),
    onInviteAction: vi.fn(),
  }
  render(
    <PermissionsStep
      backHref="/back"
      creator={null}
      members={[member] as PermissionsStepProps['members']}
      invited={[invite]}
      suggested={[]}
      generalAccess="restricted"
      canEdit
      onGeneralAccessChange={() => {}}
      onInvite={() => {}}
      onBack={() => {}}
      onContinue={() => {}}
      {...handlers}
      {...props}
    />,
  )
  return handlers
}

/** The row's button: Figma's "Manage" on every row (9270:378362). */
function manageButtons() {
  return screen.getAllByRole('button', { name: 'Manage' })
}

function openMenu(index: number) {
  fireEvent.click(manageButtons()[index] as HTMLElement)
  return within(screen.getByRole('listbox'))
}

describe('People with access (Figma 9270:378362)', () => {
  it('reads Manage on the member and the invite, whatever their level', () => {
    renderStep()
    expect(manageButtons()).toHaveLength(2)
  })

  it("asks to confirm an invite's new level", () => {
    const handlers = renderStep()
    const menu = openMenu(1)
    expect(menu.getByRole('option', { name: 'Can Review' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    fireEvent.click(menu.getByRole('option', { name: 'Can manage' }))
    expect(handlers.onChangeInviteLevel).toHaveBeenCalledWith(invite, 'manage')
    expect(handlers.onChangeLevel).not.toHaveBeenCalled()
  })

  it('does nothing when the ticked level is picked again', () => {
    const handlers = renderStep()
    fireEvent.click(openMenu(1).getByRole('option', { name: 'Can Review' }))
    expect(handlers.onChangeInviteLevel).not.toHaveBeenCalled()
  })

  it.each([
    ['Change email', 'change-email'],
    ['Resend invite', 'resend-invite'],
    ['Revoke invite...', 'revoke-invite'],
  ])("passes the invite's %s on", (label, action) => {
    const handlers = renderStep()
    fireEvent.click(openMenu(1).getByRole('option', { name: label }))
    expect(handlers.onInviteAction).toHaveBeenCalledWith(invite, action)
  })

  it("keeps a member's menu to their level and Revoke access", () => {
    const handlers = renderStep()
    const menu = openMenu(0)
    expect(menu.queryByRole('option', { name: 'Change email' })).toBeNull()
    fireEvent.click(menu.getByRole('option', { name: 'Revoke access' }))
    expect(handlers.onRevoke).toHaveBeenCalledWith(member)
  })
})
