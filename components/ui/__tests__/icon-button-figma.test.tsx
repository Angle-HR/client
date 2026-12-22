import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { IconButton, type IconButtonVariant } from '../button'
import { ICON_BUTTON_FIGMA, type IconStateSpec } from '../button/icon-button.figma'
import { TOOLTIP_TIMING } from '../tooltip/tooltip-motion'
import { ICON_BUTTON_TOOLTIP } from '../tooltip/tooltip.figma'

import { expectedClasses, missingTokens, type States } from './figma-spec'

// Checks icon-button.tsx against the Figma spec in icon-button.figma.ts.

const toStates = (spec: Record<string, IconStateSpec | undefined>): States =>
  Object.fromEntries(
    Object.entries(spec).flatMap(([k, s]) =>
      s ? [[k, { bg: s.bg, border: s.border, fg: s.icon }]] : [],
    ),
  )

const icon = <svg data-testid="icon" />

describe('Icon Button matches Figma', () => {
  for (const [variant, spec] of Object.entries(ICON_BUTTON_FIGMA)) {
    it(`${variant}: every state uses Figma's tokens`, () => {
      render(<IconButton variant={variant as IconButtonVariant} icon={icon} aria-label="Search" />)
      const classes = screen.getByRole('button').className.split(/\s+/)
      for (const expected of expectedClasses(toStates(spec))) expect(classes).toContain(expected)
      // Figma has no focus variant for light and light-w-hover: no focus colours at all.
      if (!spec.focus)
        expect(
          classes.some(
            (c) => c.startsWith('focus-visible:bg-') || c.startsWith('focus-visible:border-'),
          ),
        ).toBe(false)
      expect(classes.some((c) => c.startsWith('focus-visible:shadow'))).toBe(false)
    })

    it(`${variant}: every token exists`, () => {
      expect(missingTokens(toStates(spec))).toEqual([])
    })
  }

  it('keeps its hover look while its menu is open, except under keyboard focus', () => {
    render(<IconButton variant="tertiary" icon={icon} aria-label="More" />)
    const open = '[&[aria-haspopup][aria-expanded=true]:not(:focus-visible)]'
    const { bg, border } = ICON_BUTTON_FIGMA.tertiary.hover
    expect(screen.getByRole('button')).toHaveClass(`${open}:bg-${bg}`, `${open}:border-${border}`)
  })

  it('has no outline on top of the Figma focus style', () => {
    render(<IconButton icon={icon} aria-label="Search" />)
    const classes = screen.getByRole('button').className
    expect(classes).toContain('focus-visible:outline-none')
    expect(classes).not.toMatch(/focus-visible:outline-(2|offset)/)
  })

  it('matches the Figma sizes, padding and radius', () => {
    render(
      <>
        <IconButton size="xs" icon={icon} aria-label="xs" />
        <IconButton size="sm" icon={icon} aria-label="sm" />
        <IconButton size="md" icon={icon} aria-label="md" />
        <IconButton size="sm" variant="light-w-hover" icon={icon} aria-label="lwh" />
      </>,
    )
    const [xs, sm, md, lwh] = screen.getAllByRole('button')
    expect(xs).toHaveClass('h-[16px]', 'w-[16px]', 'p-[5px]', 'rounded-xs-4')
    expect(sm).toHaveClass('h-[24px]', 'w-[24px]', 'p-[5px]', 'rounded-sm-7')
    expect(md).toHaveClass('h-[32px]', 'w-[32px]', 'rounded-sm-7')
    // Figma oddity kept: light-w-hover at 24px is 6px round.
    expect(lwh).toHaveClass('rounded-[6px]')
    expect(lwh).not.toHaveClass('rounded-sm-7')
    expect(md).toHaveClass(
      'duration-100',
      'ease-figma-out',
      'hover:ease-figma-in',
      'active:duration-[50ms]',
      'active:ease-figma-out',
    )
  })

  it('draws the counter as Figma does', () => {
    render(<IconButton icon={icon} aria-label="Messages, 4 unread" showCounter counter={4} />)
    const badge = screen.getByText('4')
    expect(badge).toHaveClass(
      'h-[12px]',
      'min-w-[12px]',
      'px-[3px]',
      'rounded-full',
      'text-[9px]',
      'font-semibold',
      'bg-bg-btn-blue-pri-focus',
      'text-text-inverted',
    )
  })
})

describe("Icon Button's Show Tooltip matches Figma", () => {
  const cls = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/)

  it('has no tooltip unless asked', () => {
    render(<IconButton icon={icon} aria-label="Close" />)
    expect(screen.getByRole('button').querySelector('[data-size]')).toBeNull()
  })

  it(`Tool tip, ${ICON_BUTTON_TOOLTIP.size}, ${ICON_BUTTON_TOOLTIP.direction}: centred, its box ${ICON_BUTTON_TOOLTIP.gap}px above the button, on hover only`, () => {
    render(<IconButton icon={icon} aria-label="Close dialog" tooltip="Close" />)
    // The tooltip is hidden from AT, so the name is still the aria-label.
    const button = screen.getByRole('button', { name: 'Close dialog' })
    expect(cls(button)).toContain('group/icon-button')
    const tip = button.querySelector('[data-size]')!
    expect(tip.getAttribute('data-size')).toBe(ICON_BUTTON_TOOLTIP.size)
    expect(tip.getAttribute('data-direction')).toBe(ICON_BUTTON_TOOLTIP.direction)
    expect(tip.textContent).toBe('Close')
    const place = tip.parentElement!
    expect(place.getAttribute('aria-hidden')).toBe('true')
    expect(cls(place)).toEqual(
      expect.arrayContaining([
        'pointer-events-none',
        'absolute',
        // 100% is inside the 1px border, so the gap is measured from the border.
        `bottom-[calc(100%+1px+${ICON_BUTTON_TOOLTIP.gap}px)]`,
        'left-1/2',
        '-translate-x-1/2',
        // Not Figma's 100ms fade (tooltip-motion.ts): only the hover has a
        // transition, after a wait, so it leaves at once.
        'opacity-0',
        'transition-none',
        'group-hover/icon-button:opacity-100',
        'group-hover/icon-button:transition-[opacity,scale]',
        ...TOOLTIP_TIMING.split(' '),
        // Keyboard focus never waits.
        'group-focus-visible/icon-button:transition-none!',
        // Figma's Pressed and Disabled have no tooltip.
        'group-active/icon-button:opacity-0',
        'group-active/icon-button:transition-none!',
        'group-disabled/icon-button:hidden',
      ]),
    )
  })
})
