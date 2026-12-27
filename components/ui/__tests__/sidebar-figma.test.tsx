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
} from '../sidebar/sidebar.figma'
import { SidebarTitle } from '../sidebar/title'
import { TOOLTIP_TIMING } from '../tooltip/tooltip-motion'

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

  it('closed: 8px either side of the items, as the open sidebar has (Not in Figma)', () => {
    // The designer's rail (16 Dec 2026): 8px, the 33px item, 8px to the edge,
    // where the page card starts.
    expect(SIDEBAR.width.closed - SIDEBAR.paddingX - SIDEBAR_ITEM.collapsedWidth).toBe(
      SIDEBAR.paddingX,
    )
  })

  it('opens and closes over 200ms on the strong ease-out (Not in Figma), none with reduced motion', () => {
    render(
      <Sidebar>
        <div />
      </Sidebar>,
    )
    expect(classes(screen.getByRole('navigation'))).toEqual(
      expect.arrayContaining([
        'transition-[width,gap]',
        'duration-200',
        'ease-out-strong',
        'motion-reduce:transition-none',
      ]),
    )
    // The list clips the labels fading out rather than scrolling sideways.
    expect(classes(screen.getByRole('navigation').querySelector('.overflow-y-auto'))).toContain(
      'overflow-x-hidden',
    )
  })

  it('closed, the CTA fades out over 100ms and leaves the layout, hidden from AT (Not in Figma)', () => {
    const { rerender } = render(
      <Sidebar cta={<button type="button">Send us feedback</button>}>
        <div />
      </Sidebar>,
    )
    const wrapper = screen.getByRole('button', { name: 'Send us feedback' }).parentElement!
    expect(classes(wrapper)).toEqual(
      expect.arrayContaining([
        'overflow-hidden',
        'opacity-100',
        'transition-discrete',
        'duration-100',
      ]),
    )
    rerender(
      <Sidebar collapsed cta={<button type="button">Send us feedback</button>}>
        <div />
      </Sidebar>,
    )
    expect(classes(wrapper)).toEqual(expect.arrayContaining(['hidden', 'opacity-0']))
    expect(wrapper).toHaveAttribute('aria-hidden', 'true')
    expect(wrapper).toHaveAttribute('inert')
    expect(screen.queryByRole('button', { name: 'Send us feedback' })).toBeNull()
  })
})

describe('Side-bar/Item matches Figma (3913:14767)', () => {
  const {
    height,
    radius,
    paddingX,
    paddingY,
    gap,
    tagGap,
    icon,
    collapsedWidth,
    collapsedInset,
    states,
    motion,
  } = SIDEBAR_ITEM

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
      // Body/S (13px) as its token, so it grows with the rest on wide screens.
      expect.arrayContaining(['text-body-s', 'leading-[19.5px]', 'font-medium', 'truncate']),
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
    // The width sits on the item's frame, which clips the fading label.
    expect(classes(item.parentElement)).toEqual(
      expect.arrayContaining([`w-[${collapsedWidth}px]`, 'overflow-hidden']),
    )
    expect(classes(item)).toContain('w-full')
    // 10px each side of the icon: the item's 8px padding, plus the icon's 2px
    // inset, which eases with the sidebar (200ms) rather than jumping.
    const iconBox = item.firstElementChild!
    expect(classes(iconBox)).toEqual(
      expect.arrayContaining([`ml-[${collapsedInset}px]`, 'transition-[margin]', 'duration-200']),
    )
    expect(paddingX + collapsedInset + icon + collapsedInset + paddingX).toBe(collapsedWidth)
    // The label and count stay while they fade out, hidden from AT.
    const label = screen.getByText('Inbox').parentElement!.parentElement!
    expect(label).toHaveAttribute('aria-hidden', 'true')
    expect(classes(label)).toEqual(expect.arrayContaining(['opacity-0', 'duration-100']))
    expect(label).toContainElement(screen.getByText('12'))
    const dot = item.querySelector('.absolute.top-0.right-0')!
    // Not in Figma: it fades in once the item has narrowed.
    expect(classes(dot)).toEqual(
      expect.arrayContaining(['delay-100', 'duration-100', 'starting:opacity-0']),
    )
    expect(classes(dot.firstElementChild!.firstElementChild)).toEqual(
      expect.arrayContaining(['size-[4px]', 'bg-bg-notification']),
    )
  })

  it(`closed hover: Tool tip, Small, Left, ${SIDEBAR_TOOLTIP.offset.left}px right and ${SIDEBAR_TOOLTIP.offset.top}px down`, () => {
    render(<SidebarItem label="Inbox" icon={<i />} collapsed />)
    const item = screen.getByRole('button', { name: 'Inbox' })
    item.getBoundingClientRect = () => ({ top: 100, left: 10 }) as DOMRect
    fireEvent.mouseEnter(item)
    // Drawn by Tooltip (tooltip-figma.test.tsx checks it against Figma). The
    // other "Inbox" is the label, faded out on the rail.
    const tip = screen
      .getAllByText('Inbox')
      .map((el) => el.closest('[data-size]'))
      .find(Boolean)!
    expect(tip.getAttribute('data-size')).toBe(SIDEBAR_TOOLTIP.size)
    expect(tip.getAttribute('data-direction')).toBe(SIDEBAR_TOOLTIP.direction)
    expect(tip.querySelector('svg')).not.toBeNull()
    // Placed and faded by the item, hidden from AT: the item is named by its label.
    const place = tip.parentElement as HTMLElement
    expect(place.getAttribute('aria-hidden')).toBe('true')
    expect(place.style.top).toBe(`${100 + SIDEBAR_TOOLTIP.offset.top}px`)
    expect(place.style.left).toBe(`${10 + SIDEBAR_TOOLTIP.offset.left}px`)
    expect(classes(place)).toEqual(
      expect.arrayContaining([
        'fixed',
        'pointer-events-none',
        'opacity-100',
        'starting:opacity-0',
        ...TOOLTIP_TIMING.split(' '),
      ]),
    )
    // Gone at once on leave.
    fireEvent.mouseLeave(item)
    expect(classes(place)).toEqual(expect.arrayContaining(['opacity-0', 'transition-none']))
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
        'text-body-xs',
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

  it('closing, the title folds away over 200ms and fades over 100ms (Not in Figma)', () => {
    const { rerender, container } = render(<SidebarGroupItem title="Hiring" items={items} />)
    const fold = container.querySelector('section')!.firstElementChild!
    expect(classes(fold)).toEqual(
      expect.arrayContaining([
        'grid-rows-[1fr]',
        'transition-[grid-template-rows]',
        'duration-200',
        'ease-out-strong',
      ]),
    )
    rerender(<SidebarGroupItem title="Hiring" items={items} collapsed />)
    expect(classes(fold)).toContain('grid-rows-[0fr]')
    expect(fold).toHaveAttribute('aria-hidden', 'true')
    expect(fold).toHaveAttribute('inert')
    expect(classes(fold.firstElementChild)).toEqual(
      expect.arrayContaining(['min-h-0', 'overflow-hidden', 'opacity-0', 'duration-100']),
    )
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

  it(`items: a square ${SIDEBAR_COMPANY_ITEM.avatar.size}px avatar with ${SIDEBAR_COMPANY_ITEM.avatar.radius}px corners, open, closed and in the workspace list`, () => {
    const { avatar } = SIDEBAR_COMPANY_ITEM
    const square = (el: Element) => {
      expect(classes(el)).toEqual(
        expect.arrayContaining([`size-[${avatar.size}px]`, `rounded-[${avatar.radius}px]`]),
      )
      expect(el.outerHTML).not.toContain('rounded-full')
    }
    const { rerender } = render(
      <CompanySelector
        currentCompany={company}
        companies={[company, { name: 'Monzo' }].map((c, i) => ({ ...c, id: String(i) }))}
      />,
    )
    const button = screen.getByRole('button', { expanded: false, name: /Revolut/ })
    square(button.querySelector('[aria-hidden="true"]')!)
    fireEvent.click(button)
    const list = screen.getByRole('listbox')
    const listAvatars = list.querySelectorAll(`span.size-\\[${avatar.size}px\\]`)
    expect(listAvatars.length).toBeGreaterThan(0)
    listAvatars.forEach(square)
    rerender(<CompanySelector currentCompany={company} collapsed />)
    square(
      screen
        .getByRole('button', { name: 'Revolut International' })
        .querySelector('[aria-hidden="true"]')!,
    )
  })

  it(`items: the name in Semibold text/primary, then the ${SIDEBAR_COMPANY_ITEM.chevron.size}px chevron in ${SIDEBAR_COMPANY_ITEM.chevron.colour}, ${SIDEBAR_COMPANY_ITEM.nameGap}px after`, () => {
    render(<CompanySelector currentCompany={company} />)
    const name = screen.getByText('Revolut International')
    expect(classes(name)).toEqual(
      expect.arrayContaining([
        'font-semibold',
        `text-${SIDEBAR_COMPANY_ITEM.name.colour}`,
        // Figma's room at 220px; it grows with a sidebar dragged wider.
        `max-w-[calc(var(--sidebar-open,220px)-${220 - SIDEBAR_COMPANY_ITEM.name.maxWidth}px)]`,
        'truncate',
      ]),
    )
    expect(classes(name.parentElement)).toContain(`gap-[${SIDEBAR_COMPANY_ITEM.nameGap}px]`)
    const chevron = name.nextElementSibling as HTMLElement
    expect(classes(chevron)).toContain(`text-${SIDEBAR_COMPANY_ITEM.chevron.colour}`)
    expect(chevron.style.width).toBe(`${SIDEBAR_COMPANY_ITEM.chevron.size}px`)
    // Figma's gap, as a margin so it folds away with the name on the rail.
    expect(classes(name.parentElement!.parentElement)).toContain(
      `ml-[${SIDEBAR_COMPANY_ITEM.gap}px]`,
    )
  })

  it(`the toggle: ${SIDEBAR_COMPANY_SELECTOR.gap}px after the items, the light w hover Icon Button open and Tetiary closed`, () => {
    const { gap } = SIDEBAR_COMPANY_SELECTOR
    const box = SIDEBAR_COMPANY_SELECTOR.toggle.paddingX * 2 + 24
    const { rerender, container } = render(<CompanySelector currentCompany={company} />)
    // Open: one 28px row, the toggle's box at its end and the items leaving
    // room for it and the gap.
    expect(classes(container.firstElementChild)).toContain('h-[28px]')
    expect(classes(screen.getByRole('button', { name: /Revolut/ }))).toContain(
      `max-w-[calc(100%-${box + gap}px)]`,
    )
    let toggle = screen.getByRole('button', { name: 'Open sidebar settings' })
    expect(classes(toggle.parentElement)).toEqual(
      expect.arrayContaining([
        'absolute',
        'top-0',
        `left-[calc(100%-${box}px)]`,
        `w-[${box}px]`,
        'h-[28px]',
        `px-[${SIDEBAR_COMPANY_SELECTOR.toggle.paddingX}px]`,
        `py-[${SIDEBAR_COMPANY_SELECTOR.toggle.paddingY}px]`,
      ]),
    )
    // The button fills its box: 24px once the padding is taken off.
    expect(classes(toggle)).toContain('size-full!')
    expect(28 - 2 * SIDEBAR_COMPANY_SELECTOR.toggle.paddingY).toBe(24)
    // light w hover: text/Tetiary, a faint fill on hover (Not in Figma, whose is light).
    expect(classes(toggle)).toEqual(
      expect.arrayContaining(['text-text-tertiary', 'hover:bg-bg-transparent-light']),
    )
    rerender(<CompanySelector currentCompany={company} collapsed />)
    // Closed: the toggle under the avatar, the gap between them.
    expect(classes(container.firstElementChild)).toContain(`h-[${28 + gap + 28}px]`)
    toggle = screen.getByRole('button', { name: 'Open sidebar settings' })
    expect(classes(toggle)).toEqual(
      expect.arrayContaining(['text-text-secondary', 'hover:bg-bg-btn-default-tet-hover']),
    )
    // Not in Figma: the same size as the rail's items, at their left edge.
    const { closed } = SIDEBAR_COMPANY_SELECTOR.toggle
    expect(closed).toEqual({
      width: SIDEBAR_ITEM.collapsedWidth,
      height: SIDEBAR_ITEM.height,
    })
    expect(classes(toggle.parentElement)).toEqual(
      expect.arrayContaining([
        `top-[${28 + gap}px]`,
        'left-0',
        `w-[${closed.width}px]`,
        `h-[${closed.height}px]`,
        'p-0',
      ]),
    )
  })

  it('moves between open and closed with the sidebar, 200ms on the strong ease-out (Not in Figma)', () => {
    const { rerender, container } = render(<CompanySelector currentCompany={company} />)
    const motion = ['duration-200', 'ease-out-strong']
    expect(classes(container.firstElementChild)).toEqual(
      expect.arrayContaining(['transition-[height]', ...motion]),
    )
    const toggle = screen.getByRole('button', { name: 'Open sidebar settings' })
    expect(classes(toggle.parentElement)).toEqual(
      expect.arrayContaining(['transition-[top,left,width,height,padding]', ...motion]),
    )
    // The name folds away and fades, hidden from AT; the button keeps it as its name.
    rerender(<CompanySelector currentCompany={company} collapsed />)
    const fold = screen.getByText('Revolut International').parentElement!.parentElement!
    expect(classes(fold)).toEqual(
      expect.arrayContaining([
        'max-w-0',
        'ml-0',
        'overflow-hidden',
        'transition-[max-width,margin-left]',
      ]),
    )
    expect(fold).toHaveAttribute('aria-hidden', 'true')
    expect(classes(fold.firstElementChild)).toEqual(
      expect.arrayContaining(['opacity-0', 'duration-100']),
    )
    expect(screen.getByRole('button', { name: 'Revolut International' })).toBeInTheDocument()
  })

  it(`the menu: ${SIDEBAR_COMPANY_SELECTOR.menu.width}px Slots with the small shadow, full-width dividers, fading in from 5px higher over ${SIDEBAR_COMPANY_SELECTOR.motion.openMs}ms`, () => {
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
        `duration-${SIDEBAR_COMPANY_SELECTOR.motion.openMs}`,
        SIDEBAR_COMPANY_SELECTOR.motion.easing,
        'starting:-translate-y-[5px]',
        'starting:opacity-0',
      ]),
    )
    expect(classes(menu)).not.toContain('shadow-md')
    const divider = list.querySelector('li[role="presentation"]')!.firstElementChild!
    expect(classes(divider)).not.toContain('px-[8px]')
    expect(classes(divider)).toContain('py-[2px]')
  })

  it('the menu fades out over 100ms before it unmounts', () => {
    vi.useFakeTimers()
    try {
      render(<CompanySelector currentCompany={company} menuItems={menuItems} />)
      const trigger = screen.getByRole('button', { name: /Revolut/ })
      fireEvent.click(trigger)
      fireEvent.click(trigger)
      const menu = screen.getByRole('listbox').parentElement!.parentElement!
      const { closeMs } = SIDEBAR_COMPANY_SELECTOR.motion
      expect(classes(menu)).toEqual(
        expect.arrayContaining([
          `duration-${closeMs}`,
          'opacity-0',
          '-translate-y-[5px]',
          'pointer-events-none',
        ]),
      )
      act(() => {
        vi.advanceTimersByTime(closeMs)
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

describe('SidebarItem disabled (not in Figma)', () => {
  it('renders plain text that cannot be clicked or focused, with no hover', () => {
    const onClick = vi.fn()
    render(
      <SidebarItem label="Candidates" href="/dashboard/candidates" disabled onClick={onClick} />,
    )
    const item = screen.getByText('Candidates').closest('[aria-disabled="true"]')
    expect(item).not.toBeNull()
    expect(item?.tagName).toBe('SPAN')
    expect(screen.queryByRole('link')).toBeNull()
    expect(classes(item)).toContain('text-text-tertiary')
    expect(classes(item).some((c) => c.startsWith('hover:'))).toBe(false)
    fireEvent.click(item!)
    expect(onClick).not.toHaveBeenCalled()
  })
})
