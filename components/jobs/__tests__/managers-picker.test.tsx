// The Managed by chip on the jobs table opens Figma's people list
// (7964:212978), then "Invite new team members" under "Add". Everyone is
// listed on List Item / Selected rows (7964:212981), with a check at the end
// of each manager; picking adds or takes off (the user's call, 20 Dec), and
// the list stays open.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { JobsTable } from '@/components/jobs/jobs-table'
import { ManagersPicker } from '@/components/jobs/managers-picker'
import { JOB_FIXTURES } from '@/lib/jobs/fixtures'

import type { Job, JobManager } from '@/lib/jobs/types'

const PEOPLE: JobManager[] = [
  { id: 'u-me', name: 'Jerry', colour: 'fuchsia' },
  { id: 'u-alice', name: 'Alice', colour: 'green' },
  { id: 'u-dylan', name: 'Dylan', colour: 'blue' },
  { id: 'u-lucas', name: 'Lucas', colour: 'green' },
]
const [ME, ALICE, DYLAN, LUCAS] = PEOPLE as [JobManager, JobManager, JobManager, JobManager]

function open(managers: JobManager[] = [ALICE], onAdd = vi.fn(), onRemove = vi.fn()) {
  const view = render(
    <ManagersPicker
      managers={managers}
      people={PEOPLE}
      creatorId={ME.id}
      onAdd={onAdd}
      onRemove={onRemove}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: /Managed by/ }))
  return Object.assign(onAdd, { onRemove, view })
}

/** Each row's name, without its avatar's initial. */
const names = () =>
  screen
    .getAllByRole('option')
    .map((option) => option.querySelector('[data-truncates]')?.textContent)

afterEach(cleanup)

describe('Managed by list', () => {
  it('opens from the chip, 246px wide, with a search', () => {
    open()
    const trigger = screen.getByRole('button', { name: 'Managed by Alice. Add a manager' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    // The chip inside is the same chip the table showed.
    expect(within(trigger).getByText('Alice')).toBeTruthy()
    const list = screen.getByRole('listbox', { name: 'Managed by' })
    const panel = list.closest('[data-floating-panel]') as HTMLElement
    expect(panel.style.width).toBe('246px')
    expect(screen.getByRole('combobox', { name: 'Search people' })).toHaveProperty(
      'placeholder',
      'Search…',
    )
  })

  it('lists everyone but the creator, ticked when they manage the job', () => {
    open([ALICE])
    expect(names()).toEqual(['Alice', 'Dylan', 'Lucas', 'Invite new team members'])
    expect(screen.getByRole('option', { name: /Alice/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('listbox', { name: 'Managed by' })).toHaveAttribute(
      'aria-multiselectable',
      'true',
    )
  })

  it("checks managers with a 14px check at the end, as Figma's Selected row, and no tick box", () => {
    open([ALICE])
    const alice = screen.getByRole('option', { name: /Alice/ })
    const check = alice.querySelector('[data-list-item-trailing]') as HTMLElement
    expect(check).toHaveClass('size-[14px]', 'text-text-secondary')
    expect(alice.lastElementChild).toBe(check)
    expect(alice.querySelector('input, [role="checkbox"]')).toBeNull()
    // Figma: 0/8/0/6 padding and an 8px gap.
    expect(alice).toHaveClass('pl-[6px]', 'pr-[8px]', 'gap-[8px]')
    const dylan = screen.getByRole('option', { name: /Dylan/ })
    expect(dylan.querySelector('[data-list-item-trailing]')).toBeNull()
  })

  it('shows people with a 16px avatar', () => {
    open([ALICE])
    const dylan = screen.getByRole('option', { name: /Dylan/ })
    expect(dylan.getAttribute('aria-selected')).toBe('false')
    // Figma: an image in the icon slot makes the slot 16px, not the icon's 14.
    const slot = dylan.querySelector('[data-list-item-icon]') as HTMLElement
    expect(slot).toHaveClass('size-[16px]')
    expect(slot).not.toHaveClass('size-[14px]')
    expect(slot.firstElementChild).toHaveClass('size-[16px]')
    // The invite row keeps the 14px icon.
    const invite = screen.getByRole('option', { name: /Invite new team members/ })
    expect(invite.querySelector('[data-list-item-icon]')).toHaveClass('size-[14px]')
  })

  it('ends with "Invite new team members" under an "Add" title', () => {
    open()
    const add = screen.getByRole('group', { name: 'Add' })
    expect(within(add).getByRole('option').textContent).toContain('Invite new team members')
    // The people come first, in a section with a line under it and no title.
    const groups = screen.getAllByRole('group')
    expect(groups).toHaveLength(2)
    expect(groups[0]!.getAttribute('aria-labelledby')).toBeNull()
    expect(groups[0]!.className).toContain('border-b')
  })

  it('the invite row closes the list and opens the invite', () => {
    const onInvite = vi.fn()
    render(
      <ManagersPicker managers={[ALICE]} people={PEOPLE} onAdd={vi.fn()} onInvite={onInvite} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Managed by/ }))
    fireEvent.click(screen.getByRole('option', { name: /Invite new team members/ }))
    expect(onInvite).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: /Managed by/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('picking adds, picking a checked person takes them off, and the list stays open', () => {
    const onAdd = open()
    fireEvent.click(screen.getByRole('option', { name: /Lucas/ }))
    expect(onAdd).toHaveBeenCalledWith(LUCAS)
    fireEvent.click(screen.getByRole('option', { name: /Alice/ }))
    expect(onAdd.onRemove).toHaveBeenCalledWith(ALICE)
    expect(screen.getByRole('listbox', { name: 'Managed by' })).toBeTruthy()
  })

  it('stays open when the last manager is taken off, then hides once shut', () => {
    const onAdd = open([ALICE])
    onAdd.view.rerender(
      <ManagersPicker managers={[]} people={PEOPLE} creatorId={ME.id} onAdd={onAdd} />,
    )
    expect(screen.getByRole('option', { name: /Alice/ })).toHaveAttribute('aria-selected', 'false')
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search people' }), { key: 'Escape' })
    expect(screen.queryByRole('button', { name: /Managed by/ })).toBeNull()
  })

  it('narrows the list as you type, and says when nothing matches', () => {
    open()
    const search = screen.getByRole('combobox', { name: 'Search people' })
    fireEvent.change(search, { target: { value: 'dy' } })
    expect(names()).toEqual(['Dylan', 'Invite new team members'])
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('No matches')).toBeTruthy()
  })

  it('keeps everyone listed, all checked, when everyone manages the job', () => {
    open([ALICE, DYLAN, LUCAS])
    for (const name of [/Alice/, /Dylan/, /Lucas/])
      expect(screen.getByRole('option', { name })).toHaveAttribute('aria-selected', 'true')
  })

  it('closes on Escape, giving focus back to the chip, and starts again with no search', () => {
    open()
    const search = screen.getByRole('combobox', { name: 'Search people' })
    fireEvent.change(search, { target: { value: 'dy' } })
    fireEvent.keyDown(search, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    const trigger = screen.getByRole('button', { name: /Managed by/ })
    expect(document.activeElement).toBe(trigger)
    fireEvent.click(trigger)
    expect(screen.getByRole('combobox', { name: 'Search people' })).toHaveProperty('value', '')
  })

  it('the chip is transparent until pointed at or open, then takes the Chip hover fill', () => {
    render(
      <ManagersPicker
        managers={[ALICE, DYLAN, LUCAS]}
        people={PEOPLE}
        creatorId={ME.id}
        onAdd={vi.fn()}
      />,
    )
    const trigger = screen.getByRole('button', { name: /Managed by/ })
    expect(trigger).toHaveClass('group/managers')
    const chip = within(trigger).getByRole('img')
    // Transparent at rest (the user's call; Figma has the Default fill).
    expect(chip).toHaveClass('bg-transparent')
    expect(chip.className).not.toMatch(/(^| )bg-bg-transparent-light/)
    expect(chip.className).not.toMatch(/(^| )bg-bg-transparent-medium/)
    expect(chip).toHaveClass(
      'group-hover/managers:bg-bg-transparent-medium',
      'group-aria-expanded/managers:bg-bg-transparent-medium',
    )
  })

  it("stacks several people in Figma's Avatar Stack, each face cut where the next overlaps", () => {
    render(
      <ManagersPicker
        managers={[ALICE, DYLAN, LUCAS, ME]}
        people={PEOPLE}
        creatorId="someone-else"
        onAdd={vi.fn()}
      />,
    )
    const chip = within(screen.getByRole('button', { name: /Managed by/ })).getByRole('img')
    const more = chip.querySelector('[data-avatar-stack-more]') as HTMLElement
    // Three faces, then the blue tile on top (an ellipsis past three people).
    expect(more).toBeTruthy()
    const faces = Array.from(more.parentElement!.children).filter((face) => face !== more)
    expect(faces).toHaveLength(3)
    // The stack's own 4px overlap at 14px (jsdom drops the cut-out's mask-image).
    expect(faces[0]!.className).not.toMatch(/-ml-/)
    for (const face of [...faces.slice(1), more]) expect(face).toHaveClass('-ml-[4px]')
    expect(Number(more.style.zIndex)).toBeGreaterThan(
      Number((faces[2] as HTMLElement).style.zIndex),
    )
  })

  it('one manager: transparent at rest, the hover fill when pointed at', () => {
    render(<ManagersPicker managers={[ALICE]} people={PEOPLE} creatorId={ME.id} onAdd={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: /Managed by/ })
    const chip = within(trigger)
      .getByText('Alice')
      .closest('.rounded-sm-7:not(button)') as HTMLElement
    expect(chip).toHaveClass('bg-transparent', 'group-hover/managers:bg-bg-transparent-medium')
  })

  it('a second click on the chip closes it', () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: /Managed by/ }))
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('sits 4.5px under the chip and 4px left of it', () => {
    render(<ManagersPicker managers={[ALICE]} people={PEOPLE} onAdd={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: /Managed by/ })
    trigger.getBoundingClientRect = () =>
      ({ top: 320, left: 728, right: 768, bottom: 340, width: 40, height: 20 }) as DOMRect
    fireEvent.click(trigger)
    const panel = screen.getByRole('listbox').closest('[data-floating-panel]') as HTMLElement
    const placed = panel.parentElement as HTMLElement
    expect(placed.style.top).toBe('344.5px')
    expect(placed.style.left).toBe('724px')
  })

  it('stays 8px inside a narrow window', () => {
    // A 375px phone, with the table scrolled so the chip sits near the right edge.
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(375)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(246)
    render(<ManagersPicker managers={[ALICE]} people={PEOPLE} onAdd={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: /Managed by/ })
    trigger.getBoundingClientRect = () =>
      ({ top: 320, left: 300, right: 340, bottom: 340, width: 40, height: 20 }) as DOMRect
    fireEvent.click(trigger)
    const panel = screen.getByRole('listbox').closest('[data-floating-panel]') as HTMLElement
    expect((panel.parentElement as HTMLElement).style.left).toBe(`${375 - 246 - 8}px`)
    vi.restoreAllMocks()
  })
})

describe('Managed by on the jobs table', () => {
  const job: Job = {
    ...JOB_FIXTURES[0]!,
    id: 'job-x',
    createdBy: ME,
    managers: [ME, ALICE],
  }
  function table(onAddManager?: (jobId: string, person: JobManager) => void, onOpenJob = vi.fn()) {
    render(
      <JobsTable
        groups={[{ status: job.status, jobs: [job] }]}
        selectedIds={new Set()}
        menuJobId={null}
        onSelect={vi.fn()}
        onOpenMenu={vi.fn()}
        onOpenJob={onOpenJob}
        people={PEOPLE}
        onAddManager={onAddManager}
      />,
    )
    return onOpenJob
  }

  it('opens the list from the chip without opening the job', () => {
    const onAdd = vi.fn()
    const onOpenJob = table(onAdd)
    fireEvent.click(screen.getByRole('button', { name: /Managed by Jerry and Alice/ }))
    fireEvent.click(screen.getByRole('option', { name: /Dylan/ }))
    expect(onAdd).toHaveBeenCalledWith('job-x', DYLAN)
    // The list is portalled, but its clicks still bubble to the row in React.
    expect(onOpenJob).not.toHaveBeenCalled()
  })

  it('stays a plain chip when nothing handles an add', () => {
    table(undefined)
    expect(screen.queryByRole('button', { name: /Managed by/ })).toBeNull()
    expect(screen.getByRole('img', { name: /Managed by/ })).toBeTruthy()
  })
})
