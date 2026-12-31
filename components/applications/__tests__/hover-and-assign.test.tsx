import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FilterMenu } from '@/components/jobs/job-filters'
import { AvatarStack } from '@/components/ui'
import { HoverTooltip } from '@/components/ui/tooltip'
import { fakeFetch, json, sentJson } from '@/lib/__tests__/fake-fetch'
import { assigneesKey } from '@/lib/applications/assignees'
import { useApplication } from '@/lib/queries'

import { AssignedPeople } from '../assigned-people'

import type { Job } from '@/lib/jobs/types'

const person = { name: 'Ada Obi', colour: 'blue' } as Job['createdBy']
const JOBS = [
  {
    id: 'job-1',
    title: 'Product Designer',
    department: 'Design',
    employmentType: 'Full-time',
    location: 'Lagos',
    workplace: '',
    status: 'open',
    managers: [person],
    createdBy: person,
    totalApplicants: 0,
    newApplicants: 0,
    postedAt: '2026-12-01',
    createdAt: '2026-12-01',
    lastModifiedAt: '2026-12-01',
    lastViewedAt: '2026-12-01',
  },
] as Job[]

const anchor = { top: 40, left: 900, right: 960, bottom: 64 }

describe('HoverTooltip', () => {
  it('shows our small Tooltip above the thing on hover, and goes when the pointer leaves', () => {
    render(
      <HoverTooltip label="Following">
        <span role="img" aria-label="Following">
          x
        </span>
      </HoverTooltip>,
    )
    const mark = screen.getByRole('img', { name: 'Following' })
    vi.spyOn(mark.parentElement!, 'getBoundingClientRect').mockReturnValue({
      top: 200,
      bottom: 210,
      left: 100,
      width: 10,
    } as DOMRect)
    expect(document.querySelector('[data-hover-tooltip]')).toBeNull()
    fireEvent.pointerOver(mark)
    const tip = document.querySelector('[data-hover-tooltip]') as HTMLElement
    expect(tip).toHaveTextContent('Following')
    // Above it, 7px off, arrow pointing down at it, as Figma's Icon Button tooltip.
    expect(tip.style.top).toBe('193px')
    expect(tip.className).toContain('-translate-y-full')
    expect(tip.querySelector('[data-direction]')).toHaveAttribute('data-direction', 'down')
    // In the body, so a sideways-scrolling table can't clip it.
    expect(tip.parentElement).toBe(document.body)
    expect(tip).toHaveAttribute('aria-hidden', 'true')
    expect(tip.className).toContain('fixed')
    fireEvent.pointerOut(mark)
    expect(document.querySelector('[data-hover-tooltip]')).toBeNull()
  })

  it('goes under the thing only when the window top would cut it off', () => {
    render(
      <HoverTooltip label="Following">
        <span role="img" aria-label="Following">
          x
        </span>
      </HoverTooltip>,
    )
    const mark = screen.getByRole('img', { name: 'Following' })
    vi.spyOn(mark.parentElement!, 'getBoundingClientRect').mockReturnValue({
      top: 20,
      bottom: 30,
      left: 100,
      width: 10,
    } as DOMRect)
    fireEvent.pointerOver(mark)
    const tip = document.querySelector('[data-hover-tooltip]') as HTMLElement
    expect(tip.style.top).toBe('37px')
    expect(tip.className).not.toContain('-translate-y-full')
    expect(tip.querySelector('[data-direction]')).toHaveAttribute('data-direction', 'top')
  })

  it('goes to the left where the window’s right edge would cut it off', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(120)
    render(
      <HoverTooltip label="Add new time slot">
        <span role="img" aria-label="Add">
          x
        </span>
      </HoverTooltip>,
    )
    const mark = screen.getByRole('img', { name: 'Add' })
    const left = window.innerWidth - 40
    vi.spyOn(mark.parentElement!, 'getBoundingClientRect').mockReturnValue({
      top: 200,
      bottom: 224,
      left,
      width: 24,
      height: 24,
    } as DOMRect)
    fireEvent.pointerOver(mark)
    const tip = document.querySelector('[data-hover-tooltip]') as HTMLElement
    expect(tip.style.left).toBe(`${left - 7}px`)
    expect(tip.style.top).toBe('212px')
    expect(tip.querySelector('[data-direction]')).toHaveAttribute('data-direction', 'right')
    width.mockRestore()
  })

  it('goes under when the scrolling page would leave no room above', () => {
    render(
      <div data-testid="page" style={{ overflowY: 'auto' }}>
        <HoverTooltip label="Published 02 Dec 2026">
          <span>02 Dec 2026</span>
        </HoverTooltip>
      </div>,
    )
    const page = screen.getByTestId('page')
    vi.spyOn(page, 'scrollHeight', 'get').mockReturnValue(2000)
    vi.spyOn(page, 'clientHeight', 'get').mockReturnValue(700)
    vi.spyOn(page, 'getBoundingClientRect').mockReturnValue({ top: 48 } as DOMRect)
    const chip = screen.getByText('02 Dec 2026')
    vi.spyOn(chip.parentElement!, 'getBoundingClientRect').mockReturnValue({
      top: 60,
      bottom: 80,
      left: 100,
      width: 90,
    } as DOMRect)
    fireEvent.pointerOver(chip)
    const tip = document.querySelector('[data-hover-tooltip]') as HTMLElement
    expect(tip.style.top).toBe('87px')
    expect(tip.querySelector('[data-direction]')).toHaveAttribute('data-direction', 'top')
  })

  it('shows on keyboard focus too', () => {
    render(
      <HoverTooltip label="Starred">
        <button type="button">Star</button>
      </HoverTooltip>,
    )
    fireEvent.focus(screen.getByRole('button'))
    expect(document.querySelector('[data-hover-tooltip]')).toHaveTextContent('Starred')
  })
})

describe('jobs Filter menu: each field opens beside the menu on hover', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function open() {
    render(
      <FilterMenu
        jobs={JOBS}
        filters={[]}
        anchor={anchor}
        align="right"
        onChange={() => {}}
        onClose={() => {}}
      />,
    )
    const menu = screen.getByRole('listbox', { name: 'Filter by' })
    const row = (name: RegExp) => within(menu).getByRole('option', { name })
    const hover = (el: HTMLElement) => fireEvent.pointerMove(el, { pointerType: 'mouse' })
    return { row, hover }
  }

  const list = (name: string) => screen.queryByRole('listbox', { name }) as HTMLElement | null

  // jsdom does no layout: the open list is placed left of the menu by hand.
  const placeList = (name: string) => {
    const box = list(name)!.closest<HTMLElement>('.absolute')!
    box.getBoundingClientRect = () => new DOMRect(0, 0, 178, 300)
    return box
  }
  const move = (el: HTMLElement, x: number, y: number) =>
    fireEvent.pointerMove(el, { pointerType: 'mouse', clientX: x, clientY: y })

  it('opens a long list (Team) as soon as the pointer reaches it, without moving focus', () => {
    const { row, hover } = open()
    hover(row(/Team/))
    expect(list('Team')).not.toBeNull()
    expect(list('Team')!.contains(document.activeElement)).toBe(false)
  })

  it('switches at once going up and down the menu', () => {
    const { row } = open()
    move(row(/Team/), 300, 100)
    placeList('Team')
    move(row(/Managed by/), 300, 160)
    expect(list('Team')).toBeNull()
    expect(list('Managed by')).not.toBeNull()
  })

  it('holds the open list while the pointer heads into it, and switches if it stops', () => {
    const { row } = open()
    move(row(/Team/), 300, 100)
    placeList('Team')
    // Down and to the left, towards the list: cutting across Managed by.
    move(row(/Managed by/), 280, 120)
    act(() => vi.advanceTimersByTime(299))
    expect(list('Team')).not.toBeNull()
    act(() => vi.advanceTimersByTime(1))
    expect(list('Managed by')).not.toBeNull()
  })

  it('keeps the open list once the pointer is in it', () => {
    const { row } = open()
    move(row(/Team/), 300, 100)
    placeList('Team')
    move(row(/Location/), 280, 120)
    fireEvent.pointerEnter(list('Team')!.closest('.absolute')!)
    act(() => vi.advanceTimersByTime(500))
    expect(list('Team')).not.toBeNull()
  })

  it('opens at once on a click, and moves focus into the list', () => {
    const { row } = open()
    fireEvent.click(row(/Status/))
    act(() => vi.advanceTimersByTime(0))
    expect(list('Status')).not.toBeNull()
    expect(document.activeElement).toHaveAccessibleName('Search Status')
  })

  it('opens Created on as the calendar', () => {
    const { row, hover } = open()
    hover(row(/Created on/))
    expect(screen.getByRole('group', { name: 'Created on' })).toBeInTheDocument()
  })

  // The user's call (20 Dec): the list's first row sits level with the row that
  // opened it. jsdom does no layout, so each box gets a stand-in rect: the menu
  // at 100, the field rows 32 tall, and in the open list a first row 1px in
  // (the panel's padding), 36 tall for a search or 22 for "Select date".
  describe('lines the list up with its row', () => {
    const MENU_TOP = 100
    const ROW_TOP: Record<string, number> = { Status: 124, Team: 260, 'Created on': 328 }

    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        const panel = this.closest('[data-floating-panel]')
        const inMenu = panel?.querySelector('[aria-label="Filter by"]')
        if (this.matches('[data-floating-panel]') && inMenu)
          return new DOMRect(0, MENU_TOP, 220, 347)
        if (this.getAttribute('role') === 'option' && inMenu) {
          const name = Object.keys(ROW_TOP).find((key) => this.textContent?.trim().startsWith(key))
          return new DOMRect(0, ROW_TOP[name ?? 'Status'] ?? 0, 210, 32)
        }
        // The open list, 300 tall, where its `top` puts it, and its first row.
        const box = this.closest<HTMLElement>('.absolute')
        const boxTop = MENU_TOP + parseFloat(box?.style.top || '0')
        if (this === box && this.querySelector('[data-floating-panel]'))
          return new DOMRect(0, boxTop, 178, 300)
        if (panel && !inMenu && this === panel.firstElementChild)
          return new DOMRect(
            0,
            boxTop + 1,
            178,
            /Select date/.test(this.textContent ?? '') ? 22 : 36,
          )
        return new DOMRect(0, 0, 0, 0)
      })
    })
    afterEach(() => {
      vi.restoreAllMocks()
      window.innerHeight = 768
    })

    const boxOf = (listName: string) =>
      (list(listName) ?? screen.getByRole('group', { name: listName })).closest<HTMLElement>(
        '.absolute',
      )!

    it("puts a list's search level with its row", () => {
      const { row, hover } = open()
      hover(row(/Team/))
      // Team's middle is 176 down the menu (260 - 100 + 16); the search's is
      // 19 down its list (1 + 36 / 2), so the list starts 157 down.
      expect(boxOf('Team').style.top).toBe('157px')
      hover(row(/Status/))
      expect(boxOf('Status').style.top).toBe('21px')
    })

    it('puts Created on’s "Select date" level with its row', () => {
      const { row, hover } = open()
      hover(row(/Created on/))
      // 328 - 100 + 16 = 244, less "Select date"'s middle at 12 (1 + 22 / 2).
      expect(boxOf('Created on').style.top).toBe('232px')
    })

    it('still lifts a list that would run off the foot of the window', () => {
      window.innerHeight = 500
      const { row, hover } = open()
      hover(row(/Team/))
      // Level, it would end at 557 (100 + 157 + 300): 65 past 492, the window
      // less its 8px margin, so it goes up 65.
      expect(boxOf('Team').style.top).toBe('92px')
    })
  })
})

describe('AvatarStack more slot', () => {
  it('puts a given tile last and on top, even with no faces', () => {
    const { container, rerender } = render(
      <AvatarStack size={20} more={<button type="button">Add</button>}>
        {[]}
      </AvatarStack>,
    )
    const tile = container.querySelector('[data-avatar-stack-more]') as HTMLElement
    expect(within(tile).getByRole('button', { name: 'Add' })).toBeInTheDocument()
    expect(tile.className).not.toContain('-ml-[6px]')
    rerender(
      <AvatarStack size={20} maxVisible={2} showOverflow={false} more={<span>+</span>}>
        {[<span key="a">A</span>, <span key="b">B</span>]}
      </AvatarStack>,
    )
    const more = container.querySelector('[data-avatar-stack-more]') as HTMLElement
    expect(more.className).toContain('-ml-[6px]')
    expect(more.style.zIndex).toBe('3')
  })
})

describe('Assigned people kept by the server', () => {
  const RECORD = '/jobs/job-9/applications/app-9'
  afterEach(() => vi.unstubAllGlobals())

  function Shown({ onError }: { onError: (cause: unknown) => void }) {
    const record = useApplication('job-9', 'app-9')
    return (
      <AssignedPeople
        jobId="job-9"
        appId="app-9"
        assigneeIds={record.data?.assigneeIds}
        candidateName="Sofia Rossi"
        people={[
          { id: 'u1', name: 'Alice Morgan', colour: 'orange' },
          { id: 'u2', name: 'Bob Okafor', colour: 'yellow' },
        ]}
        canAssign
        onError={onError}
      />
    )
  }

  it('sends the whole list, and puts it back when refused', async () => {
    let refuse = false
    const calls = fakeFetch((request) => {
      if (request.url === RECORD) return json({ data: { id: 'app-9', assignee_ids: ['u1'] } })
      if (request.url === `${RECORD}/assignees`)
        return refuse
          ? json({ error: { code: 'VALIDATION_ERROR', message: 'no' } }, 400)
          : json({ data: sentJson<{ user_ids: string[] }>(request).user_ids })
      return json({ data: [] })
    })
    const onError = vi.fn()
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <Shown onError={onError} />
      </QueryClientProvider>,
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Assigned: Alice Morgan. Change assignees' }),
    )
    const pick = (name: RegExp) =>
      fireEvent.click(
        within(screen.getByRole('listbox', { name: 'Assignees' })).getByRole('option', { name }),
      )
    pick(/Bob Okafor/)
    await screen.findByRole('button', { name: /^Assigned: Alice Morgan, Bob Okafor/ })
    await waitFor(() =>
      expect(sentJson(calls.findLast((call) => call.method === 'put')!)).toEqual({
        user_ids: ['u1', 'u2'],
      }),
    )
    expect(window.localStorage.getItem(assigneesKey('app-9'))).toBeNull()
    refuse = true
    pick(/Alice Morgan/)
    await waitFor(() => expect(onError).toHaveBeenCalled())
    await screen.findByRole('button', { name: /^Assigned: Alice Morgan, Bob Okafor/ })
  })
})

describe('Assigned people in the candidate panel, on an older server', () => {
  const PEOPLE = [
    { id: 'u1', name: 'Alice Morgan', colour: 'orange' as const },
    { id: 'u2', name: 'Bob Okafor', colour: 'yellow' as const },
  ]
  afterEach(() => window.localStorage.clear())

  const onToast = vi.fn()
  function renderAssigned(canAssign = true) {
    onToast.mockClear()
    return render(
      <QueryClientProvider client={new QueryClient()}>
        <AssignedPeople
          jobId="job-9"
          appId="app-9"
          candidateName="Sofia Rossi"
          people={PEOPLE}
          canAssign={canAssign}
          onToast={onToast}
        />
      </QueryClientProvider>,
    )
  }

  it('starts with the blue plus alone, and adds people from the list', () => {
    renderAssigned()
    const plus = screen.getByRole('button', { name: 'Add assignee' })
    expect(plus.innerHTML).toContain('/dashboard/icons/plus-solid.svg')
    fireEvent.click(plus)
    const list = screen.getByRole('listbox', { name: 'Assignees' })
    fireEvent.click(within(list).getByRole('option', { name: /Bob Okafor/ }))
    fireEvent.click(within(list).getByRole('option', { name: /Alice Morgan/ }))
    // In the order they were added, kept in this browser.
    expect(JSON.parse(window.localStorage.getItem(assigneesKey('app-9'))!)).toEqual(['u2', 'u1'])
    expect(screen.getAllByRole('img').map((face) => face.getAttribute('aria-label'))).toEqual(
      expect.arrayContaining(['Bob Okafor', 'Alice Morgan']),
    )
    expect(
      screen.getByRole('button', { name: 'Assigned: Bob Okafor, Alice Morgan. Change assignees' }),
    ).toBeInTheDocument()
  })

  const pick = (name: RegExp) =>
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Assignees' })).getByRole('option', { name }),
    )
  const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })

  it('says who was assigned once the list closes, in one go, and Undo takes them off', () => {
    window.localStorage.setItem(assigneesKey('app-9'), JSON.stringify(['u3']))
    renderAssigned()
    fireEvent.click(screen.getByRole('button', { name: /assignee/ }))
    pick(/Bob Okafor/)
    pick(/Alice Morgan/)
    expect(onToast).not.toHaveBeenCalled()
    escape()
    expect(onToast).toHaveBeenCalledTimes(1)
    const toast = onToast.mock.calls[0]![0]
    expect(toast.message).toBe('2 people assigned to Sofia')
    act(() => toast.onUndo())
    expect(JSON.parse(window.localStorage.getItem(assigneesKey('app-9'))!)).toEqual(['u3'])
  })

  it('says nothing when a tick was taken back, or nothing changed', () => {
    renderAssigned()
    fireEvent.click(screen.getByRole('button', { name: 'Add assignee' }))
    pick(/Bob Okafor/)
    pick(/Bob Okafor/)
    escape()
    expect(onToast).not.toHaveBeenCalled()
  })

  it('says so when some were assigned and others taken off, and Undo puts both back', () => {
    window.localStorage.setItem(assigneesKey('app-9'), JSON.stringify(['u1']))
    renderAssigned()
    fireEvent.click(screen.getByRole('button', { name: /Change assignees/ }))
    pick(/Alice Morgan/)
    pick(/Bob Okafor/)
    escape()
    const toast = onToast.mock.calls[0]![0]
    expect(toast.message).toBe('Assigned people updated for Sofia')
    act(() => toast.onUndo())
    expect(JSON.parse(window.localStorage.getItem(assigneesKey('app-9'))!)).toEqual(['u1'])
  })

  it('names the one person assigned, and Undo leaves later changes alone', () => {
    renderAssigned()
    fireEvent.click(screen.getByRole('button', { name: 'Add assignee' }))
    pick(/Bob Okafor/)
    escape()
    const toast = onToast.mock.calls[0]![0]
    expect(toast.message).toBe('Bob Okafor assigned to Sofia')
    fireEvent.click(screen.getByRole('button', { name: /Change assignees/ }))
    pick(/Alice Morgan/)
    act(() => toast.onUndo())
    expect(JSON.parse(window.localStorage.getItem(assigneesKey('app-9'))!)).toEqual(['u1'])
  })

  it('unticking removes someone, and the last one clears the store', () => {
    window.localStorage.setItem(assigneesKey('app-9'), JSON.stringify(['u1']))
    renderAssigned()
    fireEvent.click(screen.getByRole('button', { name: /Change assignees/ }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Assignees' })).getByRole('option', {
        name: /Alice Morgan/,
      }),
    )
    expect(window.localStorage.getItem(assigneesKey('app-9'))).toBeNull()
    expect(screen.getByRole('button', { name: 'Add assignee' })).toBeInTheDocument()
  })

  it('shows the faces without the plus for someone who can’t act on the job', () => {
    window.localStorage.setItem(assigneesKey('app-9'), JSON.stringify(['u2', 'gone']))
    renderAssigned(false)
    expect(screen.queryByRole('button')).toBeNull()
    // Someone no longer in the workspace drops out.
    expect(screen.getAllByRole('img').map((face) => face.getAttribute('aria-label'))).toContain(
      'Bob Okafor',
    )
  })
})
