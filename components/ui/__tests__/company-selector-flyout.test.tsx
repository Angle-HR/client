import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CompanySelector } from '../sidebar/company-selector'

// Not in Figma: the theme flyout also opens when the pointer rests on its row.
const menuItems = [
  { key: 'account', label: 'Account settings' },
  {
    key: 'theme',
    label: 'Theme',
    submenu: [
      { key: 'light', label: 'Light mode' },
      { key: 'dark', label: 'Dark mode', selected: true },
    ],
  },
  { key: 'signout', label: 'Sign out', dividerBefore: true },
]

function openMenu(): void {
  render(<CompanySelector currentCompany={{ name: 'Northwind' }} menuItems={menuItems} />)
  fireEvent.click(screen.getByRole('button', { name: /Northwind/ }))
}

const row = (label: string): HTMLElement => screen.getByText(label).closest('li') as HTMLElement
const wait = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}
/** The flyout is shown, not just mounted while it fades out. */
const flyoutShown = (): boolean => {
  const lists = screen.queryAllByRole('listbox')
  const panel = lists[1]?.closest('[class*="left-[241px]"]')
  return !!panel && !panel.className.includes('pointer-events-none')
}

describe('Company selector theme flyout', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('opens after the pointer rests on its row for 100ms', () => {
    openMenu()
    fireEvent.pointerEnter(row('Theme'), { pointerType: 'mouse' })
    wait(99)
    expect(flyoutShown()).toBe(false)
    wait(1)
    expect(flyoutShown()).toBe(true)
  })

  it('does not open when the pointer only passes over the row', () => {
    openMenu()
    fireEvent.pointerEnter(row('Theme'), { pointerType: 'mouse' })
    wait(50)
    fireEvent.pointerEnter(row('Sign out'), { pointerType: 'mouse' })
    wait(500)
    expect(flyoutShown()).toBe(false)
  })

  it('still opens on click, and a click after hovering keeps it open', () => {
    openMenu()
    fireEvent.click(row('Theme'))
    expect(flyoutShown()).toBe(true)
    fireEvent.click(row('Theme'))
    expect(flyoutShown()).toBe(true)
  })

  it('closes 300ms after moving onto another row, unless the pointer reaches the flyout', () => {
    openMenu()
    fireEvent.pointerEnter(row('Theme'), { pointerType: 'mouse' })
    wait(100)
    // Cutting across Sign out on the way to the flyout's second option.
    fireEvent.pointerEnter(row('Sign out'), { pointerType: 'mouse' })
    wait(200)
    fireEvent.pointerEnter(screen.getAllByRole('listbox')[1]!, { pointerType: 'mouse' })
    wait(500)
    expect(flyoutShown()).toBe(true)

    // Settling on another row closes it.
    fireEvent.pointerEnter(row('Account settings'), { pointerType: 'mouse' })
    wait(299)
    expect(flyoutShown()).toBe(true)
    wait(1)
    expect(flyoutShown()).toBe(false)
  })

  it('leaves taps to the click', () => {
    openMenu()
    fireEvent.pointerEnter(row('Theme'), { pointerType: 'touch' })
    wait(500)
    expect(flyoutShown()).toBe(false)
  })

  it('forgets a pending hover when the menu closes', () => {
    openMenu()
    fireEvent.pointerEnter(row('Theme'), { pointerType: 'mouse' })
    fireEvent.click(screen.getByRole('button', { name: /Northwind/ }))
    wait(100)
    fireEvent.click(screen.getByRole('button', { name: /Northwind/ }))
    expect(flyoutShown()).toBe(false)
  })
})
