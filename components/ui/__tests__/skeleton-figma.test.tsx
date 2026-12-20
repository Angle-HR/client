// Skeleton against Figma (skeleton.figma.ts): the loading bar in Side-bar/Item.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SidebarItem } from '../sidebar/item'
import { SIDEBAR_ITEM } from '../sidebar/sidebar.figma'
import { Skeleton } from '../skeleton/skeleton'
import { SKELETON, SKELETON_SHIMMER, SKELETON_SIDEBAR_ITEM } from '../skeleton/skeleton.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

describe('Skeleton matches Figma (Side-bar/Item loading, 5958:70244)', () => {
  it('4px corners and a left-to-right fade between the two gradient tokens', () => {
    const { container } = render(<Skeleton className="h-[17px] w-[188px]" />)
    const bar = container.firstElementChild!
    expect(classes(bar)).toEqual(
      expect.arrayContaining([
        `rounded-xs-${SKELETON.radius}`,
        'bg-linear-to-r',
        `from-${SKELETON.from}`,
        `to-${SKELETON.to}`,
        'h-[17px]',
        'w-[188px]',
      ]),
    )
    for (const token of [SKELETON.from, SKELETON.to]) {
      expect(tokens).toContain(`--${token}:`)
      expect(globals).toContain(`--color-${token}:`)
    }
    expect(globals).toContain(`--radius-xs-${SKELETON.radius}:`)
  })

  it('no fill, stroke, shadow or opacity that Figma lacks', () => {
    const { container } = render(<Skeleton />)
    const c = classes(container.firstElementChild)
    expect(c.some((x) => /^(border|shadow|ring|outline|opacity)/.test(x))).toBe(false)
    expect(c.some((x) => x.startsWith('bg-') && x !== 'bg-linear-to-r')).toBe(false)
    expect(c.some((x) => x.startsWith('animate-') || x.startsWith('transition'))).toBe(false)
  })

  // Not in Figma: Figma's bar is still.
  it(`shimmer: a ${SKELETON_SHIMMER.via} band sweeps across, clipped to the bar, hidden with reduced motion`, () => {
    const { container } = render(<Skeleton className="h-[17px] w-[188px]" />)
    const bar = container.firstElementChild!
    expect(classes(bar)).toEqual(expect.arrayContaining(['relative', 'overflow-hidden']))
    const sheen = bar.firstElementChild!
    expect(classes(sheen)).toEqual(
      expect.arrayContaining([
        'absolute',
        'inset-0',
        SKELETON_SHIMMER.animation,
        'bg-linear-to-r',
        'from-transparent',
        `via-${SKELETON_SHIMMER.via}`,
        'to-transparent',
        SKELETON_SHIMMER.reducedMotion,
      ]),
    )
    expect(globals).toContain(
      `--animate-shimmer: shimmer ${SKELETON_SHIMMER.durationMs / 1000}s ${SKELETON_SHIMMER.easing} infinite`,
    )
    // Transform only, so it runs on the compositor.
    const keyframes = globals.slice(globals.indexOf('@keyframes shimmer'))
    expect(keyframes.slice(0, keyframes.indexOf('}\n}'))).not.toMatch(
      /left|width|background-position/,
    )
  })

  it('animated={false} draws the bar still', () => {
    const { container } = render(<Skeleton animated={false} />)
    expect(container.firstElementChild!.children).toHaveLength(0)
  })

  it('is hidden from screen readers', () => {
    const { container } = render(<Skeleton />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.firstElementChild).not.toHaveAttribute('role')
  })
})

describe("Side-bar/Item's loading row matches Figma", () => {
  const { height, radius, paddingX, paddingY, bar, collapsedWidth, collapsedPaddingX } =
    SKELETON_SIDEBAR_ITEM

  it(`open: ${height}px tall, ${radius}px corners, ${paddingY}px top and bottom, ${paddingX}px each side, the bar filling it`, () => {
    const { container } = render(<SidebarItem label="Jobs" loading />)
    const row = container.firstElementChild!
    expect(classes(row)).toEqual(
      expect.arrayContaining([
        `h-[${height}px]`,
        `rounded-sm-${radius}`,
        `px-[${paddingX}px]`,
        `py-[${paddingY}px]`,
        'w-full',
      ]),
    )
    expect(classes(row.firstElementChild)).toEqual(
      expect.arrayContaining(['h-full', 'w-full', `from-${SKELETON.from}`]),
    )
  })

  it(`collapsed: ${collapsedWidth}px wide, ${collapsedPaddingX}px each side, like the rail's items`, () => {
    const { container } = render(<SidebarItem label="Jobs" loading collapsed />)
    expect(classes(container.firstElementChild)).toEqual(
      expect.arrayContaining([`w-[${collapsedWidth}px]`, `px-[${collapsedPaddingX}px]`]),
    )
    // The bar keeps the icon's 13px, and the row the item's width.
    expect(collapsedWidth - 2 * collapsedPaddingX).toBe(bar.collapsedWidth)
    expect(collapsedWidth).toBe(SIDEBAR_ITEM.collapsedWidth)
  })
})
