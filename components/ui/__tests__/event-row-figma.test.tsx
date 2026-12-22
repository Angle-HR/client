import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EventRow, type EventRowProps } from '../event-row'
import {
  EVENT_DATE,
  EVENT_DETAILS,
  EVENT_MENU,
  EVENT_MOTION,
  EVENT_REPLY,
  EVENT_ROW,
  EVENT_STATUS,
  EVENT_TEXT,
} from '../event-row/event-row.figma'

const classes = (el: Element | null | undefined) => (el?.getAttribute('class') ?? '').split(/\s+/)

const base: EventRowProps = {
  title: 'Interview with Sofia',
  startsAt: '2026-12-11T11:45:00Z',
  endsAt: '2026-12-11T13:00:00Z',
  status: 'accepted',
  timeZone: 'Europe/London',
  now: new Date('2026-12-08T09:00:00Z'),
}
const full: EventRowProps = {
  ...base,
  meetingUrl: 'https://meet.google.com/xyz-abcd-efg',
  description: 'Quick chat.',
  attendees: [{ id: '1', name: 'Sofia', role: 'Candidate', avatar: <i />, reply: 'awaiting' }],
}
const toggle = () => screen.getByRole('button', { name: base.title })
const row = (c: HTMLElement) => c.firstElementChild!
const details = () => document.getElementById(toggle().getAttribute('aria-controls')!)!

afterEach(() => vi.useRealTimers())

describe('EventRow matches Figma (12347:101925)', () => {
  it('row: padding, corners, no fill at rest, one fill for hover and open', () => {
    const { container } = render(<EventRow {...full} />)
    const fill = EVENT_ROW.fill.active
    expect(classes(row(container))).toEqual(
      expect.arrayContaining([
        `p-[${EVENT_ROW.padding}px]`,
        `rounded-lg-${EVENT_ROW.radius}`,
        `hover:bg-${fill}`,
      ]),
    )
    expect(classes(row(container))).not.toContain(`bg-${fill}`)
    fireEvent.click(toggle())
    expect(classes(row(container))).toContain(`bg-${fill}`)
  })

  it('date tile: size, corners, stroke and type', () => {
    const { container } = render(<EventRow {...base} />)
    const tile = container.querySelector('time')!
    expect(classes(tile)).toEqual(
      expect.arrayContaining([
        `size-[${EVENT_DATE.size}px]`,
        `gap-[${EVENT_DATE.gap}px]`,
        `rounded-sm-${EVENT_DATE.radius}`,
        `bg-${EVENT_DATE.fill}`,
        `shadow-[inset_0_0_0_${EVENT_DATE.stroke.width}px_var(--color-${EVENT_DATE.stroke.token})]`,
      ]),
    )
    for (const [text, spec] of [
      ['Dec', EVENT_DATE.month],
      ['11', EVENT_DATE.day],
    ] as const) {
      expect(classes(within(tile).getByText(text))).toEqual(
        expect.arrayContaining([spec.utility, `text-${spec.colour}`, 'text-trim-cap']),
      )
    }
    expect(tile.outerHTML).not.toContain('tabular-nums')
  })

  it('title and line', () => {
    render(<EventRow {...base} />)
    expect(classes(screen.getByText(base.title))).toEqual(
      expect.arrayContaining([
        EVENT_TEXT.title.utility,
        EVENT_TEXT.title.weight,
        `text-${EVENT_TEXT.title.colour}`,
      ]),
    )
    for (const text of ['Fri', '11:45am - 1:00pm', '(1hr 15 min)']) {
      expect(classes(screen.getByText(text))).toEqual(
        expect.arrayContaining([EVENT_TEXT.line.utility, `text-${EVENT_TEXT.line.colour}`]),
      )
    }
  })

  it.each(Object.entries(EVENT_STATUS))('%s status', (status, spec) => {
    const { container } = render(<EventRow {...base} status={status as 'accepted'} />)
    expect(screen.getByText(spec.label)).toBeTruthy()
    const el = container.querySelector('[data-status]')!
    expect(el.getAttribute('data-status')).toBe(spec.status)
    expect(el.innerHTML).toContain(spec.icon)
  })

  it('details: padding, labels and reply badge', () => {
    const { container } = render(<EventRow {...full} defaultOpen />)
    const { padding, rowGap } = EVENT_DETAILS
    expect(classes(container.querySelector('dl'))).toEqual(
      expect.arrayContaining([
        `pt-[${padding.top}px]`,
        `pb-[${padding.bottom}px]`,
        `pl-[${padding.left}px]`,
        `gap-[${rowGap}px]`,
      ]),
    )
    for (const [label, pad] of [
      ['Location', EVENT_DETAILS.paddingY.location],
      ['Attendees', EVENT_DETAILS.paddingY.attendees],
      ['Description', EVENT_DETAILS.paddingY.description],
    ] as const) {
      const dt = screen.getByText(label)
      expect(classes(dt)).toContain(`w-[${EVENT_DETAILS.labelWidth}px]`)
      expect(classes(dt.parentElement)).toEqual(
        expect.arrayContaining([`py-[${pad}px]`, `gap-[${EVENT_DETAILS.labelGap}px]`]),
      )
    }
    const badge = screen.getByText(`${EVENT_REPLY.awaiting.label}:`).previousElementSibling!
    expect(classes(badge)).toContain(`size-[${EVENT_DETAILS.badge.size}px]`)
    expect(badge.innerHTML).toContain(`bg-bg-avatar-${EVENT_REPLY.awaiting.colour}`)
    expect(screen.getByText('(Candidate)')).toBeTruthy()
  })
})

describe('EventRow opening', () => {
  it('opens and closes on the title, and says so', () => {
    const onOpenChange = vi.fn()
    render(<EventRow {...full} onOpenChange={onOpenChange} />)
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(details().hasAttribute('inert')).toBe(true)
    fireEvent.click(toggle())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(details().hasAttribute('inert')).toBe(false)
    fireEvent.click(toggle())
    expect(details().hasAttribute('inert')).toBe(true)
    expect(onOpenChange.mock.calls).toEqual([[true], [false]])
  })

  it('closes on a click anywhere in the open details, up to the row’s edges', () => {
    const onOpenChange = vi.fn()
    const { container } = render(<EventRow {...full} onOpenChange={onOpenChange} />)
    for (const target of [() => screen.getByText('Quick chat.'), () => row(container)]) {
      fireEvent.click(toggle())
      expect(toggle()).toHaveAttribute('aria-expanded', 'true')
      fireEvent.click(target())
      expect(toggle()).toHaveAttribute('aria-expanded', 'false')
    }
    expect(onOpenChange.mock.calls.flat()).toEqual([true, false, true, false])
  })

  it('stays open when you use Join meeting, the menu or select text in the details', () => {
    render(<EventRow {...full} defaultOpen onEdit={vi.fn()} onCopyLink={vi.fn()} />)
    const link = within(details()).getByRole('link')
    link.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(link)
    fireEvent.click(screen.getByRole('button', { name: /^Edit/ }))
    fireEvent.click(screen.getByRole('button', { name: /More options/ }))
    fireEvent.click(screen.getByText('Copy meeting link'))
    expect(toggle()).toHaveAttribute('aria-expanded', 'true')

    const text = screen.getByText('Quick chat.')
    window.getSelection()!.selectAllChildren(text)
    fireEvent.click(text)
    expect(toggle()).toHaveAttribute('aria-expanded', 'true')
    window.getSelection()!.removeAllRanges()
    fireEvent.click(text)
    expect(toggle()).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps the arrow cursor on the card, open or closed', () => {
    const { container } = render(<EventRow {...full} />)
    for (let i = 0; i < 2; i++) {
      for (const el of [row(container), toggle()]) {
        expect(classes(el)).toContain('cursor-default')
        expect(classes(el)).not.toContain('cursor-pointer')
      }
      fireEvent.click(toggle())
    }
  })

  it('leaves opening to the caller when controlled', () => {
    const onOpenChange = vi.fn()
    render(<EventRow {...full} open={false} onOpenChange={onOpenChange} />)
    fireEvent.click(toggle())
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
  })

  it('animates height and details with the spec’s timings, and stops for reduced motion', () => {
    render(<EventRow {...full} />)
    const { height, details: d } = EVENT_MOTION
    expect(classes(details())).toEqual(
      expect.arrayContaining([
        'grid-rows-[0fr]',
        'ease-figma-out',
        `duration-${height.close}`,
        'motion-reduce:transition-none',
      ]),
    )
    const part = screen.getByText('Description').parentElement!.parentElement!
    expect(classes(part)).toEqual(
      expect.arrayContaining([
        'opacity-0',
        `-translate-y-[${d.rise}px]`,
        `duration-${d.close}`,
        'motion-reduce:translate-y-0',
      ]),
    )
    expect(part.style.transitionDelay).toBe('0ms')
    fireEvent.click(toggle())
    expect(classes(details())).toEqual(
      expect.arrayContaining(['grid-rows-[1fr]', `duration-${height.open}`]),
    )
    expect(classes(part)).toEqual(expect.arrayContaining(['opacity-100', `duration-${d.open}`]))
    expect(part.style.transitionDelay).toBe(`${d.stagger * 2}ms`)
  })

  it('moves Join meeting from the header to the details', () => {
    render(<EventRow {...full} />)
    const [header, inner] = screen.getAllByText('Join meeting').map((el) => el.closest('a')!)
    expect(header!.closest('[inert]')).toBeNull()
    expect(inner!.closest('[inert]')).toBe(details())
    fireEvent.click(toggle())
    expect(header!.closest('[inert]')).not.toBeNull()
    expect(inner!.closest('[inert]')).toBeNull()
    expect(inner!.getAttribute('href')).toBe(full.meetingUrl)
  })

  it('lines the buttons up with the title on small rows', () => {
    const { container } = render(
      <EventRow {...full} onEdit={vi.fn()} onCopyLink={vi.fn()} defaultOpen />,
    )
    const join = screen.getAllByText('Join meeting')[0]!.closest('[inert]')!
    // 45 + the button's own 6px padding = the title's edge: 44px tile + 7px gap.
    expect(classes(join.parentElement)).toEqual(
      expect.arrayContaining([
        '@max-[560px]:self-end',
        '@max-[480px]:self-start',
        `@max-[480px]:pl-[${EVENT_DATE.size + EVENT_TEXT.gapFromDate - 6}px]`,
      ]),
    )
    expect(classes(join)).toContain('@max-[480px]:grid-cols-[0fr]')
    const more = screen.getByRole('button', { name: /More options/ }).parentElement
    expect(classes(more)).toEqual(
      expect.arrayContaining([
        '@max-[480px]:absolute',
        '@max-[480px]:top-0',
        '@max-[480px]:right-0',
      ]),
    )
    expect(classes(row(container))).toContain('@container')
  })

  it('has nothing to open without details', () => {
    render(<EventRow {...base} />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('never links an address that isn’t a web page', () => {
    render(<EventRow {...full} meetingUrl="javascript:alert(1)" />)
    expect(screen.queryByText('Join meeting')).toBeNull()
  })
})

describe('EventRow menu', () => {
  const openMenu = () =>
    fireEvent.click(screen.getByRole('button', { name: `More options for ${base.title}` }))

  it('opens on the list, 190px wide, without opening the row', () => {
    render(<EventRow {...full} onCopyLink={vi.fn()} onCancelEvent={vi.fn()} />)
    openMenu()
    const list = screen.getByRole('listbox')
    expect(document.activeElement).toBe(list)
    const panel = list.closest<HTMLElement>('[data-floating-panel]')!
    expect(panel.style.width).toBe(`${EVENT_MENU.width}px`)
    expect(classes(panel)).toEqual(
      expect.arrayContaining([
        `top-[${EVENT_MENU.top}px]`,
        `right-[${EVENT_MENU.right}px]`,
        `duration-${EVENT_MOTION.menu.open}`,
        `starting:scale-[${EVENT_MOTION.menu.scale}]`,
      ]),
    )
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Copy meeting link',
      'Cancel event',
    ])
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
  })

  it('sits above the open details', () => {
    const { container } = render(<EventRow {...full} defaultOpen onCopyLink={vi.fn()} />)
    openMenu()
    const header = details().previousElementSibling!
    expect(header.contains(screen.getByRole('listbox'))).toBe(true)
    expect(classes(header)).toEqual(expect.arrayContaining(['relative', 'z-10']))
    // Keeps the header's layer inside the row, so it can't cover other rows.
    expect(classes(row(container))).toContain('isolate')
  })

  it('runs the action, fades out, then unmounts and returns focus', () => {
    vi.useFakeTimers()
    const onSendReminder = vi.fn()
    render(<EventRow {...full} onSendReminder={onSendReminder} />)
    openMenu()
    const panel = screen.getByRole('listbox').closest('[data-floating-panel]')!
    fireEvent.click(screen.getByRole('option', { name: 'Send reminder' }))
    expect(onSendReminder).toHaveBeenCalledTimes(1)
    expect(classes(panel)).toEqual(
      expect.arrayContaining(['opacity-0', `duration-${EVENT_MOTION.menu.close}`]),
    )
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: `More options for ${base.title}` }),
    )
    act(() => vi.advanceTimersByTime(EVENT_MOTION.menu.close))
    expect(panel.isConnected).toBe(false)
  })

  it.each([
    ['Escape', () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' })],
    ['a press outside', () => fireEvent.pointerDown(document.body)],
  ])('closes on %s', (_, close) => {
    vi.useFakeTimers()
    render(<EventRow {...full} onCancelEvent={vi.fn()} />)
    openMenu()
    close()
    act(() => vi.advanceTimersByTime(EVENT_MOTION.menu.close))
    expect(document.querySelector('[role="listbox"]')).toBeNull()
  })

  it('shows no ⋮ without any actions', () => {
    render(<EventRow {...full} />)
    expect(screen.queryByRole('button', { name: /More options/ })).toBeNull()
  })
})

describe('EventRow, the candidate panel’s extras (12289:338106)', () => {
  it('leaves the status out when nobody knows the replies', () => {
    const { container } = render(<EventRow {...base} status={undefined} />)
    expect(container).not.toHaveTextContent(/Accepted|Awaiting|Cancelled/)
  })

  it('a phone call shows its number, which copies', () => {
    const onCopyPhone = vi.fn()
    render(<EventRow {...base} phone="+44 7700 900956" onCopyPhone={onCopyPhone} />)
    fireEvent.click(screen.getByRole('button', { name: /7700 900956/ }))
    expect(onCopyPhone).toHaveBeenCalledOnce()
  })

  it('a cancelled event offers Schedule again', () => {
    const onScheduleAgain = vi.fn()
    render(<EventRow {...base} status="cancelled" onScheduleAgain={onScheduleAgain} />)
    fireEvent.click(screen.getByRole('button', { name: /Schedule again/ }))
    expect(onScheduleAgain).toHaveBeenCalledOnce()
  })
})
