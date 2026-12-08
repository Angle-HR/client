import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { UserChip } from '../avatar/user-chip'
import { USER_CHIP_LAYOUT, USER_CHIP_STATES } from '../avatar/user-chip.figma'

const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)
const avatar = <span data-testid="avatar" />

describe('UserChip matches Figma (9099:471819)', () => {
  it(`${USER_CHIP_LAYOUT.avatarSize}px tall, ${USER_CHIP_LAYOUT.gap}px from avatar to text`, () => {
    const { container } = render(<UserChip name="Mira" subText="Development" avatar={avatar} />)
    const root = container.firstElementChild!
    expect(classes(root)).toContain('h-[24px]')
    expect(classes(root)).toContain(`gap-[${USER_CHIP_LAYOUT.gap}px]`)
  })

  it('vertical: name over sub-text, 6px apart, trimmed to the capitals', () => {
    render(<UserChip name="Mira" subText="Development" avatar={avatar} />)
    const name = screen.getByText('Mira')
    const sub = screen.getByText('Development')
    expect(classes(name.parentElement!)).toContain('flex-col')
    expect(classes(name.parentElement!)).toContain(`gap-[${USER_CHIP_LAYOUT.vertical.gap}px]`)
    for (const el of [name, sub]) expect(classes(el)).toContain('text-trim-cap')
    expect(classes(name)).toEqual(expect.arrayContaining(['text-body-s', 'font-medium']))
    expect(classes(sub)).toContain('text-caption-s')
  })

  it('horizontal: one baseline, 3px apart', () => {
    render(<UserChip name="Mira" subText="Development" avatar={avatar} order="horizontal" />)
    const row = screen.getByText('Mira').parentElement!
    expect(classes(row)).toContain('items-baseline')
    expect(classes(row)).toContain(`gap-[${USER_CHIP_LAYOUT.horizontal.gap}px]`)
  })

  for (const state of ['rest', 'hover'] as const) {
    it(`${state}: name in ${USER_CHIP_STATES[state].title}, sub-text in ${USER_CHIP_STATES[state].sub}`, () => {
      render(<UserChip name="Mira" subText="Development" avatar={avatar} state={state} />)
      expect(classes(screen.getByText('Mira'))).toContain(`text-${USER_CHIP_STATES[state].title}`)
      expect(classes(screen.getByText('Development'))).toContain(
        `text-${USER_CHIP_STATES[state].sub}`,
      )
    })
  }

  it('hover follows the pointer only on a chip that does something, with no transition', () => {
    const onClick = vi.fn()
    const { rerender } = render(<UserChip name="Mira" avatar={avatar} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('Mira').className).not.toContain('group-hover')
    rerender(<UserChip name="Mira" avatar={avatar} onClick={onClick} />)
    const button = screen.getByRole('button', { name: 'Mira' })
    expect(classes(screen.getByText('Mira'))).toContain('group-hover/user-chip:text-text-primary')
    expect(button.className).not.toContain('transition')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalled()
  })
})
