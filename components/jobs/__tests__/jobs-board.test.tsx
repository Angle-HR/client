import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CARD_SURFACE, JobsBoard, type JobsBoardProps } from '../jobs-board'

import type { Job, JobStatus } from '@/lib/jobs/types'

const ME = { id: 'u-me', name: 'Alice Morgan', colour: 'blue' as const }

function job(id: string, title: string, status: JobStatus): Job {
  return {
    id,
    title,
    department: 'Design',
    employmentType: 'Full-time',
    location: 'UK',
    workplace: 'Hybrid',
    status,
    managers: [ME],
    createdBy: ME,
    totalApplicants: 30,
    newApplicants: 7,
    postedAt: '2026-10-15',
    createdAt: '2026-10-15',
    lastModifiedAt: '2026-10-15',
    lastViewedAt: '2026-10-15',
  }
}

const GROUPS: JobsBoardProps['groups'] = [
  {
    status: 'open',
    jobs: [job('j1', 'Visual Designer', 'open'), job('j2', 'Product Manager', 'open')],
  },
  { status: 'paused', jobs: [job('j3', 'UX Researcher', 'paused')] },
]

function renderBoard(props: Partial<JobsBoardProps> = {}) {
  const onSelect = vi.fn()
  const onOpen = vi.fn()
  const onMoveJob = vi.fn()
  render(
    <JobsBoard
      groups={GROUPS}
      selectedIds={new Set()}
      menuStatus={null}
      onSelect={onSelect}
      onOpen={onOpen}
      onMoveJob={onMoveJob}
      onOpenColumnMenu={vi.fn()}
      {...props}
    />,
  )
  return { onSelect, onOpen, onMoveJob }
}

const column = (label: string) => screen.getByRole('region', { name: label })
const card = (title: string) => screen.getByRole('article', { name: title })
const lifted = () => document.querySelector<HTMLElement>('[data-board-lifted]')
const shield = () => document.querySelector<HTMLElement>('[data-board-shield]')

// jsdom does no layout, so the hit test is told what is under the pointer.
let under: Element | null = null
Object.defineProperty(document, 'elementsFromPoint', {
  configurable: true,
  value: () => (under ? [under] : []),
})
afterEach(() => {
  under = null
})

function press(el: HTMLElement, init: Partial<PointerEventInit> = {}) {
  fireEvent.pointerDown(el, {
    button: 0,
    pointerId: 1,
    pointerType: 'mouse',
    clientX: 100,
    clientY: 100,
    ...init,
  })
}
function moveTo(target: Element | null, x = 140, y = 130) {
  under = target
  fireEvent.pointerMove(window, { pointerId: 1, clientX: x, clientY: y })
}
function release() {
  fireEvent.pointerUp(window, { pointerId: 1 })
}

describe('Jobs board: the job menu on a card (the list’s, not in Figma)', () => {
  it('a right-click opens it at the pointer in place of the browser’s menu', () => {
    const onOpenJobMenu = vi.fn()
    const { onOpen } = renderBoard({ onOpenJobMenu })
    const proceeded = fireEvent.contextMenu(card('UX Researcher'), { clientX: 220, clientY: 140 })
    expect(proceeded).toBe(false)
    expect(onOpenJobMenu).toHaveBeenCalledTimes(1)
    const [id, point] = onOpenJobMenu.mock.calls[0]!
    expect(id).toBe('j3')
    expect([point.left, point.top]).toEqual([220, 140])
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('the keyboard’s menu key (no pointer) opens it just inside the card', () => {
    const onOpenJobMenu = vi.fn()
    renderBoard({ onOpenJobMenu })
    fireEvent.contextMenu(card('UX Researcher'), { clientX: 0, clientY: 0 })
    const [, point] = onOpenJobMenu.mock.calls[0]!
    // jsdom's card box is at 0,0.
    expect([point.left, point.top]).toEqual([12, 12])
  })

  it('leaves the browser’s menu alone when there is no job menu', () => {
    renderBoard()
    expect(fireEvent.contextMenu(card('UX Researcher'))).toBe(true)
  })

  it('keeps the card in its Hover look while its menu is open, picked or not', () => {
    renderBoard({ menuJobId: 'j3', onOpenJobMenu: vi.fn() })
    for (const token of CARD_SURFACE.menuOpen.split(' ')) {
      expect(card('UX Researcher')).toHaveClass(token)
    }
    expect(CARD_SURFACE.menuOpen).not.toMatch(/hover:/)
    for (const token of CARD_SURFACE.rest.split(' ')) {
      expect(card('Visual Designer')).toHaveClass(token)
    }
  })

  it('a picked card keeps the picked Hover look while its menu is open', () => {
    renderBoard({ menuJobId: 'j3', selectedIds: new Set(['j3']), onOpenJobMenu: vi.fn() })
    for (const token of CARD_SURFACE.menuOpenSelected.split(' ')) {
      expect(card('UX Researcher')).toHaveClass(token)
    }
  })
})

describe('Jobs board: clicks and Shift', () => {
  it('a press that hardly moves is a click: it opens the job and picks nothing', () => {
    const { onSelect, onOpen } = renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Open jobs'), 102, 101)
    release()
    fireEvent.click(card('Visual Designer'))
    expect(lifted()).toBeNull()
    expect(onOpen).toHaveBeenCalledWith('j1')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('Shift-click picks a run, and ⌘-click the card alone', () => {
    const { onSelect, onOpen } = renderBoard()
    fireEvent.click(card('Visual Designer'), { shiftKey: true })
    expect(onSelect).toHaveBeenLastCalledWith('j1', { range: true })
    fireEvent.click(card('Visual Designer'), { metaKey: true })
    expect(onSelect).toHaveBeenLastCalledWith('j1', { range: false })
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('Shift-click on a picked card runs too, so a run can shrink', () => {
    const { onSelect } = renderBoard({ selectedIds: new Set(['j1']) })
    fireEvent.click(card('UX Researcher'), { shiftKey: true })
    expect(onSelect).toHaveBeenLastCalledWith('j3', { range: true })
    fireEvent.click(card('Visual Designer'), { shiftKey: true })
    expect(onSelect).toHaveBeenLastCalledWith('j1', { range: true })
  })

  it('Enter opens the job, Space picks it (on its title, the card’s button)', () => {
    const { onSelect, onOpen } = renderBoard()
    const title = (name: string) => within(card(name)).getByRole('button', { name })
    expect(title('Visual Designer')).toHaveAttribute('aria-pressed', 'false')
    fireEvent.keyDown(title('Visual Designer'), { key: 'Enter' })
    expect(onOpen).toHaveBeenCalledWith('j1')
    fireEvent.keyDown(title('Product Manager'), { key: ' ' })
    expect(onSelect).toHaveBeenLastCalledWith('j2', { range: false })
    // Space's keyup would click the button and open the job too.
    expect(fireEvent.keyUp(title('Product Manager'), { key: ' ' })).toBe(false)
  })

  it('Shift on a press does not stretch the page’s text selection', () => {
    renderBoard()
    const event = fireEvent.mouseDown(card('Product Manager'), { shiftKey: true })
    expect(event).toBe(false)
    expect(fireEvent.mouseDown(card('Product Manager'))).toBe(true)
  })
})

describe('Jobs board: dragging between columns, as Figma 7964:212736', () => {
  it('lifts a solid copy in its Hover state that follows the pointer 1:1', () => {
    renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Open jobs'), 140, 130)
    const copy = lifted()!
    expect(copy).not.toBeNull()
    // Grabbed at (100, 100) on a card at (0, 0): the card keeps that point under the pointer.
    expect(copy.style.transform).toBe('translate3d(40px, 30px, 0)')
    moveTo(column('Open jobs'), 175, 90)
    expect(copy.style.transform).toBe('translate3d(75px, -10px, 0)')
    expect(copy.getAttribute('aria-hidden')).toBe('true')
    expect(copy.className).toContain('pointer-events-none')
    expect(copy.className).not.toContain('opacity')
    const surface = copy.firstElementChild as HTMLElement
    for (const token of CARD_SURFACE.lifted.split(' ')) expect(surface).toHaveClass(token)
    expect(within(copy).queryByRole('button')).toBeNull()
    release()
  })

  it('leaves the placeholder behind: Figma State=empty, its rows hidden', () => {
    renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Open jobs'))
    const slot = card('Visual Designer')
    for (const token of CARD_SURFACE.placeholder.split(' ')) expect(slot).toHaveClass(token)
    expect(slot.firstElementChild).toHaveClass('invisible')
    release()
  })

  it('shows the grabbing hand everywhere while a card is held', () => {
    renderBoard()
    press(card('Visual Designer'))
    expect(shield()).toBeNull()
    moveTo(column('Open jobs'))
    expect(shield()).toHaveClass('fixed', 'inset-0', 'cursor-grabbing')
    release()
    expect(shield()).toBeNull()
  })

  it('never takes a card into Draft: no veil, no move', () => {
    const { onMoveJob } = renderBoard({ groups: [...GROUPS, { status: 'draft', jobs: [] }] })
    press(card('Visual Designer'))
    moveTo(column('Draft'))
    expect(screen.queryByText('Board ordered by date created')).toBeNull()
    release()
    expect(onMoveJob).not.toHaveBeenCalled()
  })

  it('takes a draft into Open and nowhere else', () => {
    const { onMoveJob } = renderBoard({
      groups: [...GROUPS, { status: 'draft', jobs: [job('j4', 'Copywriter', 'draft')] }],
    })
    press(card('Copywriter'))
    moveTo(column('Paused jobs'))
    expect(screen.queryByText('Board ordered by date created')).toBeNull()
    moveTo(column('Open jobs'))
    release()
    expect(onMoveJob).toHaveBeenCalledExactlyOnceWith('j4', 'open')
  })

  it('veils the other column under the pointer, not its own', () => {
    renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Open jobs'))
    expect(within(column('Open jobs')).queryByText('Board ordered by date created')).toBeNull()
    moveTo(column('Paused jobs'))
    const label = within(column('Paused jobs')).getByText('Board ordered by date created')
    const veil = label.parentElement!
    // bg/Transparent/inverted-strong, 10px corners, the label centred.
    expect(veil).toHaveClass(
      'absolute',
      'inset-0',
      'rounded-lg-10',
      'bg-bg-transparent-inverted-strong',
      'items-center',
      'justify-center',
    )
    // A 1px inside stroke dashed 4/4: a 2px line on the edge, its outer half clipped.
    const rect = veil.querySelector('rect')!
    expect(rect.getAttribute('stroke-dasharray')).toBe('4 4')
    expect(rect.getAttribute('stroke-width')).toBe('2')
    expect(rect.getAttribute('rx')).toBe('10')
    expect(rect).toHaveClass('stroke-border-transparent-medium')
    expect(veil.querySelector('svg')).toHaveClass('overflow-hidden')
    // The label: bg/secondary, 5px corners, 6px in, a 12px icon 2px from the text.
    expect(label).toHaveClass('bg-bg-secondary', 'rounded-sm-5', 'p-[6px]', 'gap-[2px]')
    release()
  })

  it('lights the column held over in Figma’s Active tint, its header in the Hover tint', () => {
    renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Paused jobs'))
    expect(column('Paused jobs')).toHaveClass('bg-bg-table-paused')
    const header = column('Paused jobs').querySelector('header')!.firstElementChild!
    expect(header).toHaveClass('bg-bg-table-paused')
    expect(column('Open jobs')).toHaveClass('bg-bg-transparent-lighter')
    release()
  })

  it('moves the job when it is let go over another column', () => {
    const { onMoveJob } = renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Paused jobs'))
    release()
    expect(onMoveJob).toHaveBeenCalledWith('j1', 'paused')
  })

  it('does nothing when let go over its own column, outside any column, or after Escape', () => {
    const { onMoveJob } = renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Paused jobs'))
    moveTo(column('Open jobs'))
    release()
    press(card('Visual Designer'))
    moveTo(null)
    release()
    press(card('Visual Designer'))
    moveTo(column('Paused jobs'))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(within(column('Paused jobs')).queryByText('Board ordered by date created')).toBeNull()
    release()
    expect(onMoveJob).not.toHaveBeenCalled()
  })

  it('does not count the click that ends a drag as a click on the card', () => {
    const { onSelect, onOpen } = renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Paused jobs'))
    release()
    fireEvent.click(card('Visual Designer'))
    expect(onSelect).not.toHaveBeenCalled()
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('keeps the column it landed in Active until the pointer leaves it', () => {
    renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Paused jobs'))
    release()
    expect(column('Paused jobs')).toHaveClass('bg-bg-table-paused')
    expect(within(column('Paused jobs')).queryByText('Board ordered by date created')).toBeNull()
    fireEvent.pointerLeave(column('Paused jobs'), { relatedTarget: column('Open jobs') })
    expect(column('Paused jobs')).toHaveClass('bg-bg-transparent-lighter')
  })

  it('takes the copy away once it has settled', async () => {
    renderBoard()
    press(card('Visual Designer'))
    moveTo(column('Paused jobs'))
    release()
    await waitFor(() => expect(lifted()).toBeNull())
    expect(card('Visual Designer').className).not.toContain('bg-transparent-medium')
  })

  it('leaves touch alone, so a finger still scrolls the board', () => {
    renderBoard()
    press(card('Visual Designer'), { pointerType: 'touch' })
    moveTo(column('Paused jobs'))
    expect(lifted()).toBeNull()
    release()
  })

  it('never uses the browser’s own drag and drop', () => {
    renderBoard()
    expect(card('Visual Designer')).not.toHaveAttribute('draggable')
    const event = fireEvent.dragStart(card('Visual Designer'))
    expect(event).toBe(false)
  })
})

describe('Jobs board column header', () => {
  it('sticks to the top of the board on an opaque bg/secondary, Figma’s fills over it', () => {
    renderBoard()
    const header = column('Paused jobs').querySelector('header')!
    expect(header).toHaveClass('sticky', 'top-0', 'bg-bg-secondary')
    expect(header.firstElementChild).toHaveClass(
      'h-[32px]',
      'bg-bg-transparent-lighter',
      'hover:bg-bg-table-paused',
    )
  })
})

// act() keeps React quiet about the settle's state change landing after a test.
afterEach(async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
})

describe('Jobs board: scrolls by itself near its edges while a card is held', () => {
  // jsdom does no layout: the board is told it is 1000px wide with 4000px more to the right.
  let frames: FrameRequestCallback[] = []
  let scrollLeft = 0
  afterEach(() => {
    fireEvent.pointerUp(window, { pointerId: 1 })
    vi.unstubAllGlobals()
  })

  function setUp(): void {
    frames = []
    scrollLeft = 0
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    renderBoard()
    const scroller = document.querySelector<HTMLElement>('.overflow-auto')!
    scroller.setAttribute('style', 'overflow-x: auto; overflow-y: auto')
    Object.defineProperties(scroller, {
      scrollWidth: { configurable: true, get: () => 5000 },
      clientWidth: { configurable: true, get: () => 1000 },
      scrollLeft: {
        configurable: true,
        get: () => scrollLeft,
        set: (value: number) => {
          scrollLeft = Math.max(0, Math.min(4000, Math.round(value)))
        },
      },
    })
    scroller.getBoundingClientRect = () =>
      ({ left: 0, right: 1000, top: 0, bottom: 600, width: 1000, height: 600 }) as DOMRect
  }

  /** Holds a card with the pointer at `x`, then runs frames `every` ms apart for `ms`. */
  function holdAt(x: number, ms: number, every = 16): number {
    fireEvent.pointerDown(card('Visual Designer'), {
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 500,
      clientY: 300,
    })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: x, clientY: 300 })
    for (let time = 1000; time <= 1000 + ms; time += every) {
      const due = frames
      frames = []
      act(() => {
        for (const frame of due) frame(time)
      })
    }
    return scrollLeft
  }

  it('scrolls fast with the pointer near the edge, after a short build-up', () => {
    setUp()
    // 10px from the edge: 1307px/s once built up, after 300ms.
    expect(holdAt(990, 1000)).toBeGreaterThan(1000)
    expect(scrollLeft).toBeLessThan(1300)
  })

  it('barely nudges the board in the first moment, so passing through the zone is safe', () => {
    setUp()
    expect(holdAt(990, 96)).toBeLessThan(40)
  })

  it('starts well before the last 48px, slowly, and not at all outside the zone', () => {
    setUp()
    // 100px from the edge, a third into the 150px zone: about 167px/s.
    const at100 = holdAt(900, 1000)
    expect(at100).toBeGreaterThan(60)
    expect(at100).toBeLessThan(250)
    fireEvent.pointerUp(window, { pointerId: 1 })
    scrollLeft = 0
    expect(holdAt(800, 1000)).toBe(0)
  })

  it('goes the same distance at any frame rate', () => {
    setUp()
    const fast = holdAt(990, 1000, 8)
    fireEvent.pointerUp(window, { pointerId: 1 })
    scrollLeft = 0
    const slow = holdAt(990, 1000, 33)
    expect(Math.abs(fast - slow) / fast).toBeLessThan(0.06)
  })

  it('scrolls back towards the left edge the same way', () => {
    setUp()
    scrollLeft = 2000
    expect(2000 - holdAt(10, 1000)).toBeGreaterThan(1000)
  })
})

describe('Jobs board: Managed by on a card adds people, as in the list (not in Figma)', () => {
  const BOB = { id: 'u-bob', name: 'Bob Okafor', colour: 'yellow' as const }
  const managing = () => ({ people: [ME, BOB], onAdd: vi.fn() })

  it('the chip opens the list; picking someone adds them, and the job stays shut', () => {
    const m = managing()
    const { onOpen } = renderBoard({ managing: m })
    const chip = within(card('Visual Designer')).getByRole('button', {
      name: 'Managed by Alice Morgan. Add a manager',
    })
    fireEvent.click(chip)
    expect(chip).toHaveAttribute('aria-expanded', 'true')
    const list = screen.getByRole('listbox', { name: 'Managed by' })
    // Alice already manages it, so only Bob is offered.
    fireEvent.click(within(list).getByRole('option', { name: /Bob Okafor/ }))
    expect(m.onAdd).toHaveBeenCalledWith('j1', BOB)
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('a press in the list does not start a drag of the card', () => {
    renderBoard({ managing: managing() })
    fireEvent.click(within(card('Visual Designer')).getByRole('button', { name: /^Managed by/ }))
    const option = screen.getByRole('option', { name: /Bob Okafor/ })
    fireEvent.pointerDown(option, {
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 10,
      clientY: 10,
    })
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 80, clientY: 90 })
    expect(lifted()).toBeNull()
    fireEvent.pointerUp(window, { pointerId: 1 })
  })

  it('stays a plain chip without managing, and on the copy in hand', () => {
    renderBoard()
    expect(
      within(card('Visual Designer')).queryByRole('button', { name: /^Managed by/ }),
    ).toBeNull()
  })
})
