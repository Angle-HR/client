import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FilterMenu } from '@/components/jobs/job-filters'
import { AvatarStack } from '@/components/ui'
import { HoverTooltip } from '@/components/ui/tooltip'
import { assigneesKey } from '@/lib/applications/assignees'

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
  it('shows our small Tooltip under the thing on hover, and goes when the pointer leaves', () => {
    render(
      <HoverTooltip label="Following">
        <span role="img" aria-label="Following">
          x
        </span>
      </HoverTooltip>,
    )
    const mark = screen.getByRole('img', { name: 'Following' })
    expect(document.querySelector('[data-hover-tooltip]')).toBeNull()
    fireEvent.pointerOver(mark)
    const tip = document.querySelector('[data-hover-tooltip]') as HTMLElement
    expect(tip).toHaveTextContent('Following')
    // In the body, so a sideways-scrolling table can't clip it.
    expect(tip.parentElement).toBe(document.body)
    expect(tip).toHaveAttribute('aria-hidden', 'true')
    expect(tip.className).toContain('fixed')
    fireEvent.pointerOut(mark)
    expect(document.querySelector('[data-hover-tooltip]')).toBeNull()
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

describe('Assigned people in the candidate panel', () => {
  const PEOPLE = [
    { id: 'u1', name: 'Alice Morgan', colour: 'orange' as const },
    { id: 'u2', name: 'Bob Okafor', colour: 'yellow' as const },
  ]
  afterEach(() => window.localStorage.clear())

  function renderAssigned(canAssign = true) {
    return render(
      <QueryClientProvider client={new QueryClient()}>
        <AssignedPeople appId="app-9" people={PEOPLE} canAssign={canAssign} />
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
