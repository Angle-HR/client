import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ListItemPermission } from '../list/list-item-permission'
import {
  PERMISSION_ACTION,
  PERMISSION_EMAIL,
  PERMISSION_LAYOUT,
  PERMISSION_STATUS,
} from '../list/list-item-permission.figma'

const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)
const avatar = <span data-testid="avatar" />

describe('ListItemPermission matches Figma (9126:476057)', () => {
  it(`a ${PERMISSION_LAYOUT.height}px row, ${PERMISSION_LAYOUT.radius}px corners, parts ${PERMISSION_LAYOUT.itemGap}px apart`, () => {
    const { container } = render(
      <ListItemPermission name="Justus" email="j@openhr.com" avatar={avatar} />,
    )
    const row = container.firstElementChild!
    expect(classes(row)).toEqual(
      expect.arrayContaining([
        `h-[${PERMISSION_LAYOUT.height}px]`,
        `rounded-lg-${PERMISSION_LAYOUT.radius}`,
        `gap-[${PERMISSION_LAYOUT.gap}px]`,
      ]),
    )
    expect(classes(row.firstElementChild!)).toContain(`gap-[${PERMISSION_LAYOUT.itemGap}px]`)
    // No fill and no hover on the row itself.
    expect(row.className).not.toMatch(/\bbg-|hover:/)
  })

  it('team member: avatar 4px from the name in Body S Medium, text/primary', () => {
    render(<ListItemPermission name="Justus" email="j@openhr.com" avatar={avatar} />)
    const name = screen.getByText('Justus')
    expect(classes(name)).toEqual(
      expect.arrayContaining(['text-body-s', 'font-medium', 'text-text-primary']),
    )
    expect(classes(name.parentElement!)).toContain(`gap-[${PERMISSION_LAYOUT.avatar.gap}px]`)
    expect(screen.getByTestId('avatar')).toBeTruthy()
  })

  it('not a team member: the user-circle icon in text/Tetiary', () => {
    const { container } = render(<ListItemPermission email="j@openhr.com" status="invited" />)
    const icon = container.querySelector(`[class*="text-${PERMISSION_LAYOUT.icon.colour}"]`)!
    expect(icon.innerHTML).toContain(PERMISSION_LAYOUT.icon.name)
    expect(classes(icon)).toContain(`size-[${PERMISSION_LAYOUT.icon.size}px]`)
  })

  it('the email is a transparent chip in text/Secondary', () => {
    render(<ListItemPermission email="j@openhr.com" />)
    expect(classes(screen.getByText('j@openhr.com'))).toContain('text-text-secondary')
  })

  it('without a name the email moves left to line up with names (not in Figma)', () => {
    const { unmount } = render(<ListItemPermission email="j@openhr.com" status="invited" />)
    const shift = `-ml-[${PERMISSION_EMAIL.alignOffset}px]`
    expect(screen.getByText('j@openhr.com').closest(`[class*="${shift}"]`)).not.toBeNull()
    unmount()
    render(<ListItemPermission name="Justus" email="j@openhr.com" />)
    expect(screen.getByText('j@openhr.com').closest(`[class*="${shift}"]`)).toBeNull()
  })

  for (const status of ['active', 'invited', 'declined'] as const) {
    const tag = PERMISSION_STATUS[status]
    it(`${status}: ${tag ? `${tag.label} tag, ${tag.color}, xSmall Medium` : 'no tag'}`, () => {
      render(<ListItemPermission name="Justus" email="j@openhr.com" status={status} />)
      if (!tag) {
        expect(screen.queryByText(/Invited|Declined/)).toBeNull()
        return
      }
      const label = screen.getByText(tag.label)
      expect(label.closest(`[class*="bg-bg-tags-${tag.color}"]`)).toBeTruthy()
    })
  }

  it('the action: Tertiary 24px button with the chevron; Manage, or Options on a declined invite', () => {
    const onAction = vi.fn()
    const { rerender } = render(
      <ListItemPermission name="Justus" email="j@openhr.com" onAction={onAction} />,
    )
    const manage = screen.getByRole('button', { name: /Manage/ })
    expect(manage.className).toContain('bg-bg-btn-default-tet-rest')
    expect(classes(manage)).toContain('h-[24px]')
    expect(manage.innerHTML).toContain(PERMISSION_ACTION.icon)
    fireEvent.click(manage)
    expect(onAction).toHaveBeenCalled()
    rerender(<ListItemPermission email="j@openhr.com" status="declined" />)
    expect(screen.getByRole('button', { name: /Options/ })).toBeTruthy()
  })

  it('passes menu props to the button', () => {
    render(
      <ListItemPermission
        email="j@openhr.com"
        actionLabel="Can view"
        actionProps={{ 'aria-haspopup': 'menu', 'aria-expanded': true }}
      />,
    )
    const button = screen.getByRole('button', { name: /Can view/ })
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(button.getAttribute('aria-expanded')).toBe('true')
  })

  it('not in Figma: the action takes at most 45% of the row', () => {
    render(<ListItemPermission name="Justus" email="j@openhr.com" actionLabel="Manage" />)
    const wrapper = screen.getByRole('button', { name: 'Manage' }).parentElement!
    expect(classes(wrapper)).toEqual(expect.arrayContaining(['flex', 'max-w-[45%]', 'shrink-0']))
  })
})
