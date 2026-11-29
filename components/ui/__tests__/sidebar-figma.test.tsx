// Sidebar against Figma (sidebar.figma.ts): Side-bar/Item, Title, Group Item,
// Company Selector (and its items) and Side-bar, from the Components page.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { CompanySelector } from '../sidebar/company-selector'
import { SidebarGroupItem } from '../sidebar/group-item'
import { SidebarItem } from '../sidebar/item'
import { Sidebar } from '../sidebar/sidebar'
import {
  SIDEBAR,
  SIDEBAR_COMPANY_ITEM,
  SIDEBAR_COMPANY_SELECTOR,
  SIDEBAR_EASE,
  SIDEBAR_GROUP,
  SIDEBAR_ITEM,
  SIDEBAR_TITLE,
  SIDEBAR_TOOLTIP,
  sidebarTooltipOutline,
} from '../sidebar/sidebar.figma'
import { SidebarTitle } from '../sidebar/title'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
const ease = (curve: string) => `ease-[${curve}]`

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

function expectToken(token: string) {
  expect(tokens).toContain(`--${token}:`)
  expect(globals).toContain(`--color-${token}:`)
}

describe('Side-bar matches Figma (7747:274577)', () => {
  it(`open: ${SIDEBAR.width.open}px wide, padding ${SIDEBAR.paddingY}/${SIDEBAR.paddingX}, ${SIDEBAR.gap.open}px between nav, CTA and footer`, () => {
    render(
      <Sidebar companySelector={<div />} cta={<div />} footer={<div />}>
        <div />
      </Sidebar>,
    )
    const nav = screen.getByRole('navigation')
    expect(classes(nav)).toEqual(
      expect.arrayContaining([
        `w-[${SIDEBAR.width.open}px]`,
        `px-[${SIDEBAR.paddingX}px]`,
        `py-[${SIDEBAR.paddingY}px]`,
        `gap-[${SIDEBAR.gap.open}px]`,
      ]),
    )
    const wrapper = nav.firstElementChild!
    expect(classes(wrapper)).toContain(`gap-[${SIDEBAR.selectorGap}px]`)
    expect(classes(wrapper.lastElementChild)).toContain(`gap-[${SIDEBAR.groupGap}px]`)
  })

  it(`closed: ${SIDEBAR.width.closed}px wide, ${SIDEBAR.gap.closed}px apart`, () => {
    render(
      <Sidebar collapsed>
        <div />
      </Sidebar>,
    )
    expect(classes(screen.getByRole('navigation'))).toEqual(
      expect.arrayContaining([`w-[${SIDEBAR.width.closed}px]`, `gap-[${SIDEBAR.gap.closed}px]`]),
    )
  })
})

describe('Side-bar/Item matches Figma (3913:14767)', () => {
  const { height, radius, paddingX, paddingY, gap, tagGap, icon, collapsedWidth, states, motion } =
    SIDEBAR_ITEM

  it(`${height}px tall, ${radius}px corners, padding ${paddingY}/${paddingX}, ${gap}px gap, a ${icon}px icon`, () => {
    render(<SidebarItem label="Inbox" icon={<i />} />)
    const item = screen.getByRole('button', { name: 'Inbox' })
    expect(classes(item)).toEqual(
      expect.arrayContaining([
        `h-[${height}px]`,
        `rounded-sm-${radius}`,
        `px-[${paddingX}px]`,
        `py-[${paddingY}px]`,
        `gap-[${gap}px]`,
        'w-full',
      ]),
    )
    expect(classes(item.firstElementChild)).toContain(`size-[${icon}px]`)
    const label = screen.getByText('Inbox')
    expect(classes(label)).toEqual(
      expect.arrayContaining(['text-[13px]', 'leading-[19.5px]', 'font-medium', 'truncate']),
    )
  })

  it(`rest ${states.rest.text}; hover ${states.hover.bg} and ${states.hover.text}, ${motion.durationMs}ms`, () => {
    render(<SidebarItem label="Inbox" />)
    const c = classes(screen.getByRole('button', { name: 'Inbox' }))
    expect(c).toEqual(
      expect.arrayContaining([
        `text-${states.rest.text}`,
        `hover:bg-${states.hover.bg}`,
        `hover:text-${states.hover.text}`,
        'transition-colors',
        `duration-${motion.durationMs}`,
        motion.leave,
        `hover:${motion.enter}`,
      ]),
    )
    // Rest has no fill.
    expect(c.some((x) => x.startsWith('bg-'))).toBe(false)
    expect(c.some((x) => /^(border|shadow|ring|outline|opacity)/.test(x))).toBe(false)
    for (const token of [states.rest.text, states.hover.bg, states.hover.text]) expectToken(token)
  })

  it(`Click (the current page): ${states.active.bg} and ${states.active.text}, no hover`, () => {
    render(<SidebarItem label="Inbox" active />)
    const item = screen.getByRole('button', { name: 'Inbox' })
    const c = classes(item)
    expect(c).toEqual(
      expect.arrayContaining([
        `bg-${states.active.bg}`,
        `text-${states.active.text}`,
        motion.enter,
      ]),
    )
    expect(c.filter((x) => x.startsWith('hover:'))).toEqual([])
    expect(c).not.toContain(`text-${states.rest.text}`)
    expect(item).toHaveAttribute('aria-current', 'page')
    expectToken(states.active.bg)
  })

  it(`a tag sits ${tagGap}px after the label ("Show Tag")`, () => {
    render(<SidebarItem label="Inbox" tag={<span data-testid="tag" />} />)
    const tag = screen.getByTestId('tag')
    const wrapper = tag.parentElement!.parentElement!
    expect(classes(wrapper)).toContain(`gap-[${tagGap}px]`)
    expect(wrapper.firstElementChild).toBe(screen.getByText('Inbox'))
  })

  it('a count is the grey plain xLarge count; unread is the 4px red dot in a 14px box', () => {
    const { unmount } = render(<SidebarItem label="Inbox" notificationCount={12} />)
    const count = screen.getByText('12')
    expect(count).toBeInTheDocument()
    // Notification's plain count: Fira Code in text/Secondary.
    expect(classes(count.parentElement)).toEqual(
      expect.arrayContaining(['font-mono', 'text-text-secondary']),
    )
    unmount()
    render(<SidebarItem label="Schedule" unread />)
    const box = screen.getByRole('button', { name: 'Schedule' }).querySelector('.w-\\[14px\\]')!
    expect(classes(box)).toEqual(expect.arrayContaining(['justify-center', 'shrink-0']))
    expect(classes(box.firstElementChild!.firstElementChild)).toEqual(
      expect.arrayContaining(['size-[4px]', 'bg-bg-notification']),
    )
  })

  it(`closed: ${collapsedWidth}px wide, the count becomes the 4px red dot at the top-right corner`, () => {
    render(<SidebarItem label="Inbox" icon={<i />} notificationCount={12} collapsed />)
    const item = screen.getByRole('button', { name: 'Inbox' })
    expect(classes(item)).toContain(`w-[${collapsedWidth}px]`)
    expect(screen.queryByText('12')).toBeNull()
    const dot = item.querySelector('.absolute.top-0.right-0')!
    expect(classes(dot.firstElementChild!.firstElementChild)).toEqual(
      expect.arrayContaining(['size-[4px]', 'bg-bg-notification']),
    )
  })

  it(`closed hover: the tooltip, ${SIDEBAR_TOOLTIP.offset.left}px right and ${SIDEBAR_TOOLTIP.offset.top}px down, drawn as Figma's one-piece Union`, () => {
    render(<SidebarItem label="Inbox" icon={<i />} collapsed />)
    const item = screen.getByRole('button', { name: 'Inbox' })
    item.getBoundingClientRect = () => ({ top: 100, left: 10 }) as DOMRect
    fireEvent.mouseEnter(item)
    const tip = screen.getByText('Inbox').parentElement!
    expect(tip.style.top).toBe(`${100 + SIDEBAR_TOOLTIP.offset.top}px`)
    expect(tip.style.left).toBe(`${10 + SIDEBAR_TOOLTIP.offset.left}px`)
    expect(classes(tip)).toEqual(
      expect.arrayContaining([
        `text-${SIDEBAR_TOOLTIP.text}`,
        `h-[${SIDEBAR_TOOLTIP.height}px]`,
        `px-[${SIDEBAR_TOOLTIP.paddingX}px]`,
        'opacity-100',
        'duration-50',
        'ease-figma-in',
      ]),
    )
    // The box draws nothing itself: the fill, stroke and shadow are the shape's.
    expect(classes(tip).some((x) => /^(bg-|rounded|shadow|border)/.test(x))).toBe(false)

    const shape = tip.querySelector('svg')!
    const { arrowWidth } = SIDEBAR_TOOLTIP.outline
    expect(shape.getAttribute('height')).toBe(`${SIDEBAR_TOOLTIP.height}`)
    expect(classes(shape)).toEqual(
      expect.arrayContaining([
        `-left-[${arrowWidth}px]`,
        `[filter:${SIDEBAR_TOOLTIP.shadow.map((s) => `drop-shadow(${s})`).join('_')}]`,
      ]),
    )
    // jsdom measures the label as 0 wide, so the box is its two corners.
    const outline = sidebarTooltipOutline(0)
    const clip = shape.querySelector('clipPath')!
    expect(clip.querySelector('path')!.getAttribute('d')).toBe(outline)
    const [fill, stroke] = shape.querySelectorAll(':scope > path')
    expect(fill!.getAttribute('d')).toBe(outline)
    expect(classes(fill!)).toContain(`fill-${SIDEBAR_TOOLTIP.bg}`)
    // Figma's 0.5px inside stroke: 1px on the path, clipped to the inside.
    expect(stroke!.getAttribute('d')).toBe(outline)
    expect(stroke!.getAttribute('clip-path')).toBe(`url(#${clip.id})`)
    expect(stroke!.getAttribute('stroke-width')).toBe(`${SIDEBAR_TOOLTIP.stroke.weight * 2}`)
    expect(stroke!.getAttribute('stroke-linejoin')).toBe(SIDEBAR_TOOLTIP.stroke.join)
    expect(classes(stroke!)).toEqual(
      expect.arrayContaining(['fill-none', `stroke-${SIDEBAR_TOOLTIP.stroke.token}`]),
    )
    expectToken(SIDEBAR_TOOLTIP.stroke.token)
    // Fades out in place on leave.
    fireEvent.mouseLeave(item)
    expect(classes(screen.getByText('Inbox').parentElement)).toEqual(
      expect.arrayContaining(['opacity-0', 'ease-figma-out']),
    )
  })

  it("the tooltip's outline is the Union's left end, then the box's 6px right corners placed by width", () => {
    const { arrowWidth, left } = SIDEBAR_TOOLTIP.outline
    const { height: h, radius: r } = SIDEBAR_TOOLTIP
    const right = 50 + arrowWidth
    expect(sidebarTooltipOutline(50)).toBe(
      `M11.693 0H${right - r}A${r} ${r} 0 0 1 ${right} ${r}V${h - r}A${r} ${r} 0 0 1 ${right - r} ${h}${left}Z`,
    )
    // The arrow's tip, from Figma 11659:473530, sits halfway down at x 0.
    expect(left).toContain(`L0 ${h / 2}`)
  })

  it('bg/black is #171717 light and #222 dark, as in Figma', () => {
    expectToken(SIDEBAR_TOOLTIP.bg)
    const decls = [...tokens.matchAll(/--bg-black: var\(--color-([\w-]+)\)/g)].map((m) => m[1])
    expect(decls).toEqual(['dark-grey-1', 'dark-grey-3', 'dark-grey-3'])
  })
})

describe('Side-bar/Title matches Figma (3935:37282)', () => {
  const { height, radius, paddingX, paddingY, gap, caret, states } = SIDEBAR_TITLE

  it(`${height}px row, padding ${paddingY}/${paddingX}, a ${caret}px caret ${gap}px after Body/xS Medium`, () => {
    render(<SidebarTitle label="Hiring" />)
    const title = screen.getByRole('button', { name: 'Hiring' })
    expect(classes(title)).toEqual(
      expect.arrayContaining([
        `h-[${height}px]`,
        `px-[${paddingX}px]`,
        `py-[${paddingY}px]`,
        `gap-[${gap}px]`,
        `rounded-sm-${radius}`,
        'text-[12px]',
        'leading-[19.2px]',
        'font-medium',
        `text-${states.rest.text}`,
        `hover:bg-${states.hover.bg}`,
        `hover:text-${states.hover.text}`,
        'duration-50',
        'ease-figma-out',
        'hover:ease-figma-in',
      ]),
    )
    const icon = title.querySelector('span[style]') as HTMLElement
    expect(icon.style.width).toBe(`${caret}px`)
  })

  it(`the caret turns with the group: ${SIDEBAR_GROUP.open.durationMs}ms open, ${SIDEBAR_GROUP.close.durationMs}ms closed`, () => {
    const { rerender } = render(<SidebarTitle label="Hiring" />)
    let icon = screen.getByRole('button').querySelector('span[style]')!
    expect(classes(icon)).toEqual(
      expect.arrayContaining(['duration-50', ease(SIDEBAR_EASE.groupOpen)]),
    )
    expect(classes(icon)).not.toContain('-rotate-90')
    rerender(<SidebarTitle label="Hiring" closed />)
    icon = screen.getByRole('button').querySelector('span[style]')!
    expect(classes(icon)).toEqual(
      expect.arrayContaining(['-rotate-90', 'duration-100', ease(SIDEBAR_EASE.groupClose)]),
    )
  })

  it('Hoverable=no: the label alone, no caret, no hover', () => {
    render(<SidebarTitle label="Hiring" hoverable={false} />)
    const heading = screen.getByRole('heading', { name: 'Hiring' })
    expect(heading.querySelector('span[style]')).toBeNull()
    expect(classes(heading).some((x) => x.startsWith('hover:'))).toBe(false)
  })
})

describe('Side-bar/Group Item matches Figma (3941:38297)', () => {
  const items = [
    { label: 'Jobs', href: '/jobs' },
    { label: 'Candidates', href: '/candidates' },
  ]

  it(`items ${SIDEBAR_GROUP.itemGap}px apart; opens in ${SIDEBAR_GROUP.open.durationMs}ms and closes in ${SIDEBAR_GROUP.close.durationMs}ms on Figma's curves`, () => {
    const { rerender, container } = render(<SidebarGroupItem title="Hiring" items={items} />)
    const list = container.querySelector('ul')!
    expect(classes(list)).toContain(`gap-[${SIDEBAR_GROUP.itemGap}px]`)
    expect(classes(list.parentElement)).toEqual(
      expect.arrayContaining(['grid-rows-[1fr]', 'duration-50', ease(SIDEBAR_GROUP.open.easing)]),
    )
    rerender(<SidebarGroupItem title="Hiring" items={items} open={false} />)
    expect(classes(container.querySelector('ul')!.parentElement)).toEqual(
      expect.arrayContaining(['grid-rows-[0fr]', 'duration-100', ease(SIDEBAR_GROUP.close.easing)]),
    )
  })

  it('closed sidebar: no title, the items always show', () => {
    render(<SidebarGroupItem title="Hiring" items={items} open={false} collapsed />)
    expect(screen.queryByRole('button', { name: 'Hiring' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Jobs' })).toBeInTheDocument()
  })
})

describe('Side-bar/Company Selector matches Figma (4048:67662, items 4048:67434)', () => {
  const company = { name: 'Revolut International' }
  const menuItems = [
    { key: 'account', label: 'Account settings' },
    { key: 'workspace', label: 'Workspace settings', dividerBefore: true },
    {
      key: 'theme',
      label: 'Light mode',
      submenu: [
        { key: 'light', label: 'Light mode' },
        { key: 'dark', label: 'Dark mode', selected: true },
      ],
    },
  ]

  it(`items: ${SIDEBAR_COMPANY_ITEM.height}px, ${SIDEBAR_COMPANY_ITEM.radius}px corners, hugging, hover ${SIDEBAR_COMPANY_ITEM.hover} over 50ms`, () => {
    render(<CompanySelector currentCompany={company} />)
    const button = screen.getByRole('button', { expanded: false, name: /Revolut/ })
    const c = classes(button)
    expect(c).toEqual(
      expect.arrayContaining([
        `h-[${SIDEBAR_COMPANY_ITEM.height}px]`,
        `rounded-sm-${SIDEBAR_COMPANY_ITEM.radius}`,
        `px-[${SIDEBAR_COMPANY_ITEM.paddingX}px]`,
        `hover:bg-${SIDEBAR_COMPANY_ITEM.hover}`,
        'duration-50',
        'ease-figma-out',
        'hover:ease-figma-in',
        'min-w-0',
      ]),
    )
    // Hugs its content: the toggle's frame takes the rest.
    expect(c).not.toContain('flex-1')
    expect(c).not.toContain('hover:bg-bg-transparent-light')
  })

  it(`items: the name in Semibold text/primary, then the ${SIDEBAR_COMPANY_ITEM.chevron.size}px chevron in ${SIDEBAR_COMPANY_ITEM.chevron.colour}, ${SIDEBAR_COMPANY_ITEM.nameGap}px after`, () => {
    render(<CompanySelector currentCompany={company} />)
    const name = screen.getByText('Revolut International')
    expect(classes(name)).toEqual(
      expect.arrayContaining([
        'font-semibold',
        `text-${SIDEBAR_COMPANY_ITEM.name.colour}`,
        `max-w-[${SIDEBAR_COMPANY_ITEM.name.maxWidth}px]`,
        'truncate',
      ]),
    )
    expect(classes(name.parentElement)).toContain(`gap-[${SIDEBAR_COMPANY_ITEM.nameGap}px]`)
    const chevron = name.nextElementSibling as HTMLElement
    expect(classes(chevron)).toContain(`text-${SIDEBAR_COMPANY_ITEM.chevron.colour}`)
    expect(chevron.style.width).toBe(`${SIDEBAR_COMPANY_ITEM.chevron.size}px`)
    expect(classes(name.parentElement!.parentElement)).toContain(
      `gap-[${SIDEBAR_COMPANY_ITEM.gap}px]`,
    )
  })

  it(`the toggle: ${SIDEBAR_COMPANY_SELECTOR.gap}px after the items, the light Icon Button open and Tetiary closed`, () => {
    const { rerender, container } = render(<CompanySelector currentCompany={company} />)
    expect(classes(container.firstElementChild)).toContain(
      `gap-[${SIDEBAR_COMPANY_SELECTOR.gap}px]`,
    )
    let toggle = screen.getByRole('button', { name: 'Open sidebar settings' })
    expect(classes(toggle.parentElement)).toEqual(
      expect.arrayContaining([
        'flex-1',
        'justify-end',
        `px-[${SIDEBAR_COMPANY_SELECTOR.toggle.paddingX}px]`,
        'h-[28px]',
      ]),
    )
    // light: text/Tetiary, no fill on hover.
    expect(classes(toggle)).toEqual(
      expect.arrayContaining(['text-text-tertiary', 'hover:bg-transparent']),
    )
    rerender(<CompanySelector currentCompany={company} collapsed />)
    toggle = screen.getByRole('button', { name: 'Open sidebar settings' })
    expect(classes(toggle)).toEqual(
      expect.arrayContaining(['text-text-secondary', 'hover:bg-bg-btn-default-tet-hover']),
    )
    expect(classes(toggle.parentElement)).not.toContain('flex-1')
  })

  it(`the menu: ${SIDEBAR_COMPANY_SELECTOR.menu.width}px Slots with the small shadow, full-width dividers, fading in from 5px higher over 50ms`, () => {
    render(<CompanySelector currentCompany={company} menuItems={menuItems} />)
    fireEvent.click(screen.getByRole('button', { name: /Revolut/ }))
    const list = screen.getByRole('listbox')
    const menu = list.parentElement!.parentElement!
    expect(classes(menu)).toEqual(
      expect.arrayContaining([
        `w-[${SIDEBAR_COMPANY_SELECTOR.menu.width}px]`,
        `top-[${SIDEBAR_COMPANY_SELECTOR.menu.top}px]`,
        'shadow-slots-small',
        `rounded-lg-${SIDEBAR_COMPANY_SELECTOR.menu.radius}!`,
        'duration-50',
        'ease-figma-in',
        'starting:-translate-y-[5px]',
        'starting:opacity-0',
      ]),
    )
    expect(classes(menu)).not.toContain('shadow-md')
    const divider = list.querySelector('li[role="presentation"]')!.firstElementChild!
    expect(classes(divider)).not.toContain('px-[8px]')
    expect(classes(divider)).toContain('py-[2px]')
  })

  it('the menu fades out over 50ms before it unmounts', () => {
    vi.useFakeTimers()
    try {
      render(<CompanySelector currentCompany={company} menuItems={menuItems} />)
      const trigger = screen.getByRole('button', { name: /Revolut/ })
      fireEvent.click(trigger)
      fireEvent.click(trigger)
      const menu = screen.getByRole('listbox').parentElement!.parentElement!
      expect(classes(menu)).toEqual(
        expect.arrayContaining(['opacity-0', '-translate-y-[5px]', 'pointer-events-none']),
      )
      act(() => {
        vi.advanceTimersByTime(50)
      })
      expect(screen.queryByRole('listbox')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it(`the theme flyout: ${SIDEBAR_COMPANY_SELECTOR.flyout.width}px at x ${SIDEBAR_COMPANY_SELECTOR.flyout.left}, small shadow`, () => {
    render(<CompanySelector currentCompany={company} menuItems={menuItems} />)
    fireEvent.click(screen.getByRole('button', { name: /Revolut/ }))
    fireEvent.click(screen.getAllByText('Light mode')[0]!)
    const flyout = screen.getAllByRole('listbox')[1]!.parentElement!.parentElement!
    expect(classes(flyout)).toEqual(
      expect.arrayContaining([
        `w-[${SIDEBAR_COMPANY_SELECTOR.flyout.width}px]`,
        `left-[${SIDEBAR_COMPANY_SELECTOR.flyout.left}px]`,
        'shadow-slots-small',
        'starting:-translate-x-[20px]',
        'starting:-translate-y-[11px]',
      ]),
    )
    // Figma keeps the Theme row at Rest while its flyout is open.
    const themeRow = screen.getAllByText('Light mode')[0]!.closest('li')!
    expect(classes(themeRow)).toContain('hover:bg-bg-transparent-light')
    expect(classes(themeRow)).not.toContain('bg-bg-transparent-light')
  })
})
