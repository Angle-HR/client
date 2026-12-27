import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { headingInto, sideListSide } from '../floating'
import { ColumnMenu, JobRowMenu } from '../job-menus'

import type { Job } from '@/lib/jobs/types'

const person = { name: 'Ada Obi', colour: 'blue' } as Job['createdBy']
const job = {
  id: 'job-1',
  title: 'Product Designer',
  department: 'Design',
  employmentType: '',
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
} as Job

const anchor = { top: 100, left: 400, right: 424, bottom: 124 }

describe("job menu A (Figma's, now only at ?jobMenu=a)", () => {
  beforeEach(() => window.history.replaceState(null, '', '/dashboard/jobs?jobMenu=a'))
  afterEach(() => {
    window.sessionStorage.clear()
    window.history.replaceState(null, '', '/')
  })

  it('draws the row menu as a FloatingInput with 24px list items', () => {
    render(
      <JobRowMenu
        job={job}
        anchor={anchor}
        onAction={() => {}}
        onChangeStatus={() => {}}
        onClose={() => {}}
        canChangeClosingDate
      />,
    )
    const panel = document.querySelector('[data-floating-panel]')
    expect(panel).not.toBeNull()
    expect(panel?.getAttribute('style')).toContain('width: 190px')
    const rows = screen.getAllByRole('option')
    expect(rows.length).toBeGreaterThan(5)
    for (const row of rows) expect(row.className).toContain('h-[24px]')
    // The status rows sit under the design system's section title.
    expect(screen.getByRole('group', { name: 'Change status' })).toBeTruthy()
    // Delete is the danger row.
    expect(screen.getByRole('option', { name: 'Delete' }).className).toContain('hover:bg-bg-danger')
    // The popover itself draws no surface of its own any more.
    expect(panel?.parentElement?.className).not.toContain('bg-bg-secondary')
  })

  it('takes focus on the list and runs a row with the arrow keys and Enter', () => {
    const onAction = vi.fn()
    const onClose = vi.fn()
    render(
      <JobRowMenu
        job={job}
        anchor={anchor}
        onAction={onAction}
        onChangeStatus={() => {}}
        onClose={onClose}
        canChangeClosingDate
      />,
    )
    const list = screen.getByRole('listbox', { name: 'Actions for Product Designer' })
    expect(document.activeElement).toBe(list)
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(screen.getByRole('option', { name: 'Edit Job' }).hasAttribute('data-active')).toBe(true)
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(onAction).toHaveBeenCalledWith('edit')
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on Escape and runs a row on click', () => {
    const onClose = vi.fn()
    const onSelectAll = vi.fn()
    render(
      <ColumnMenu
        label="Open column"
        anchor={anchor}
        onSelectAll={onSelectAll}
        onExport={() => {}}
        onClose={onClose}
      />,
    )
    fireEvent.click(screen.getByRole('option', { name: 'Select all in column' }))
    expect(onSelectAll).toHaveBeenCalled()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

describe('Change closing date in the row menus', () => {
  const names = () => screen.getAllByRole('option').map((row) => row.textContent)
  for (const variant of ['a', 'b'] as const) {
    it(`menu ${variant.toUpperCase()} offers it only to someone who may change it`, () => {
      window.history.replaceState(null, '', `/dashboard/jobs?jobMenu=${variant}`)
      const props = {
        job,
        anchor,
        onAction: () => {},
        onChangeStatus: () => {},
        onClose: () => {},
      }
      const { unmount } = render(<JobRowMenu {...props} canChangeClosingDate />)
      expect(names()).toContain('Change closing date')
      unmount()
      // Tier 2 (HR 2) and Tier 3 (Line manager) can't edit a published job.
      render(<JobRowMenu {...props} canChangeClosingDate={false} />)
      expect(names()).not.toContain('Change closing date')
      expect(names()).toContain('Edit Job')
      window.history.replaceState(null, '', '/')
    })
  }
})

describe('job menu B, built like the Filter menu (the A/B test; not in Figma)', () => {
  const renderMenu = (props: Partial<Parameters<typeof JobRowMenu>[0]> = {}) =>
    render(
      <JobRowMenu
        job={job}
        anchor={anchor}
        onAction={() => {}}
        onChangeStatus={() => {}}
        onClose={() => {}}
        canChangeClosingDate
        {...props}
      />,
    )
  const pickB = () => window.history.replaceState(null, '', '/dashboard/jobs?jobMenu=b')
  afterEach(() => {
    vi.useRealTimers()
    window.sessionStorage.clear()
    window.history.replaceState(null, '', '/')
  })

  it('is the menu every tab shows, with nothing in the address (agreed 21 Dec)', () => {
    window.sessionStorage.clear()
    window.history.replaceState(null, '', '/dashboard/jobs')
    renderMenu()
    expect(screen.getByRole('option', { name: /Change status/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Paused' })).toBeNull()
  })

  it('?jobMenu=b shows the Filter-sized menu, and the tab keeps it until ?jobMenu=a', () => {
    pickB()
    const { unmount } = renderMenu()
    const panel = document.querySelector('[data-floating-panel]')
    expect(panel?.getAttribute('style')).toContain('width: 220px')
    for (const row of screen.getAllByRole('option')) expect(row.className).toContain('h-[32px]')
    // The statuses wait in their own list; the menu has one row for them.
    expect(screen.queryByRole('option', { name: 'Paused' })).toBeNull()
    expect(screen.getByRole('option', { name: 'Change status' })).toBeTruthy()
    unmount()

    window.history.replaceState(null, '', '/dashboard/jobs')
    const again = renderMenu()
    expect(screen.getByRole('option', { name: 'Change status' })).toBeTruthy()
    again.unmount()

    window.history.replaceState(null, '', '/dashboard/jobs?jobMenu=a')
    renderMenu()
    expect(document.querySelector('[data-floating-panel]')?.getAttribute('style')).toContain(
      'width: 190px',
    )
    expect(screen.getByRole('option', { name: 'Paused' })).toBeTruthy()
  })

  it('reaching Change status opens the statuses at once; picking one changes it', () => {
    pickB()
    const onChangeStatus = vi.fn()
    const onClose = vi.fn()
    renderMenu({ onChangeStatus, onClose })
    fireEvent.pointerMove(screen.getByRole('option', { name: 'Change status' }))
    const list = screen.getByRole('listbox', { name: 'Change status of Product Designer' })
    const rows = within(list).getAllByRole('option')
    expect(rows.map((row) => row.textContent)).toEqual(['Paused', 'Closed', 'Archived'])
    for (const row of rows) expect(row.className).toContain('h-[32px]')
    fireEvent.click(within(list).getByRole('option', { name: 'Closed' }))
    expect(onClose).toHaveBeenCalled()
    expect(onChangeStatus).toHaveBeenCalledWith('closed')
  })

  it('another row closes the statuses at once, unless the pointer is heading into them', () => {
    vi.useFakeTimers()
    pickB()
    renderMenu()
    const name = 'Change status of Product Designer'
    const move = (row: string, x: number, y: number) =>
      fireEvent.pointerMove(screen.getByRole('option', { name: row }), {
        pointerType: 'mouse',
        clientX: x,
        clientY: y,
      })
    const place = () => {
      const box = screen.getByRole('listbox', { name }).closest<HTMLElement>('.absolute')!
      box.getBoundingClientRect = () => new DOMRect(0, 200, 178, 140)
      return box
    }
    move('Change status', 300, 260)
    place()
    // Down and left towards the list, across Delete: it stays.
    move('Delete', 290, 262)
    act(() => vi.advanceTimersByTime(200))
    fireEvent.pointerEnter(place())
    act(() => vi.advanceTimersByTime(500))
    expect(screen.getByRole('listbox', { name })).toBeTruthy()
    // Straight up the menu: it closes at once.
    move('Change status', 300, 260)
    move('Export', 300, 200)
    expect(screen.queryByRole('listbox', { name })).toBeNull()
  })

  it('runs its rows on with no gap, Change status included, and a divider above Delete', () => {
    pickB()
    renderMenu()
    const groups = screen.getAllByRole('group')
    expect(groups).toHaveLength(2)
    expect(
      within(groups[0]!)
        .getAllByRole('option')
        .map((row) => row.textContent),
    ).toEqual([
      'View applicants',
      'Edit Job',
      'Change closing date',
      'Assign to…',
      'Duplicate',
      'Copy link',
      'Export',
      'Change status',
    ])
    expect(groups[0]!.className).toContain('border-b')
    expect(within(groups[1]!).getByRole('option').textContent).toBe('Delete')
  })

  it('tries 28px rows, the status list too (not in Figma)', () => {
    pickB()
    renderMenu()
    for (const row of screen.getAllByRole('option')) expect(row).toHaveClass('h-[28px]!')
    fireEvent.pointerMove(screen.getByRole('option', { name: 'Change status' }))
    const list = screen.getByRole('listbox', { name: 'Change status of Product Designer' })
    for (const row of within(list).getAllByRole('option')) expect(row).toHaveClass('h-[28px]!')
  })

  it('the statuses rise from the foot of the menu rather than hanging below it', () => {
    pickB()
    renderMenu()
    fireEvent.pointerMove(screen.getByRole('option', { name: 'Change status' }))
    const box = screen
      .getByRole('listbox', { name: 'Change status of Product Designer' })
      .closest<HTMLElement>('.absolute')!
    expect(box).toHaveClass('bottom-0')
    expect(box.style.top).toBe('')
  })

  it('a click on Change status opens the statuses and moves focus into them', () => {
    pickB()
    renderMenu()
    fireEvent.click(screen.getByRole('option', { name: 'Change status' }))
    expect(document.activeElement).toBe(
      screen.getByRole('listbox', { name: 'Change status of Product Designer' }),
    )
  })
})

describe('headingInto: is the pointer on its way into a side list?', () => {
  // A list on the menu's left, from x 0 to 178 and y 200 to 340.
  const list = { left: 0, right: 178, top: 200, bottom: 340 }
  it('yes, moving left on a line that meets the list', () => {
    expect(headingInto({ x: 300, y: 260 }, { x: 290, y: 262 }, list)).toBe(true)
    expect(headingInto({ x: 300, y: 260 }, { x: 290, y: 260 }, list)).toBe(true)
  })
  it('no, moving straight up or down the menu, away from it, or past its ends', () => {
    expect(headingInto({ x: 300, y: 260 }, { x: 300, y: 290 }, list)).toBe(false)
    expect(headingInto({ x: 300, y: 260 }, { x: 310, y: 265 }, list)).toBe(false)
    expect(headingInto({ x: 300, y: 260 }, { x: 290, y: 300 }, list)).toBe(false)
  })
  it('works for a list on the right too', () => {
    const right = { left: 400, right: 578, top: 200, bottom: 340 }
    expect(headingInto({ x: 300, y: 260 }, { x: 310, y: 262 }, right)).toBe(true)
    expect(headingInto({ x: 300, y: 260 }, { x: 290, y: 262 }, right)).toBe(false)
  })
})

describe('sideListSide: where Change status and Move to stage open', () => {
  // A 220px menu, the list 178px wide, in a 1280px window.
  it('in front, on the right, when there is room', () => {
    expect(sideListSide({ left: 548, right: 768 }, 178, 1280)).toBe('right')
  })

  it('on the left when the menu is near the right edge', () => {
    expect(sideListSide({ left: 1000, right: 1220 }, 178, 1280)).toBe('left')
  })

  it('keeps 8px clear of the edge: 178px of room plus 8 is just enough', () => {
    expect(sideListSide({ left: 874, right: 1094 }, 178, 1280)).toBe('right')
    expect(sideListSide({ left: 875, right: 1095 }, 178, 1280)).toBe('left')
  })

  it('where there is more room when neither side fits', () => {
    expect(sideListSide({ left: 100, right: 300 }, 400, 600)).toBe('right')
    expect(sideListSide({ left: 300, right: 500 }, 400, 600)).toBe('left')
  })
})

describe.each(['a', 'b'])('a draft’s menu, version %s', (variant) => {
  beforeEach(() => window.history.replaceState(null, '', `/dashboard/jobs?jobMenu=${variant}`))
  afterEach(() => {
    window.sessionStorage.clear()
    window.history.replaceState(null, '', '/')
  })

  const rowsOf = (changes: Partial<Job>) => {
    render(
      <JobRowMenu
        job={{ ...job, status: 'draft', ...changes }}
        anchor={anchor}
        onAction={() => {}}
        onChangeStatus={() => {}}
        onClose={() => {}}
        canChangeClosingDate={false}
      />,
    )
    return screen.getAllByRole('option').map((row) => row.textContent)
  }

  it('offers only what a draft can do', () => {
    expect(rowsOf({})).toEqual(['Edit Job', 'Assign to…', 'Duplicate', 'Delete'])
  })

  it('keeps View applicants when the job has some from being open before', () => {
    expect(rowsOf({ totalApplicants: 3 })[0]).toBe('View applicants')
  })
})
