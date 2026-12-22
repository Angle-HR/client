import { fireEvent, render, screen, within } from '@testing-library/react'
import React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { buttonClasses } from '@/components/ui/button/button-classes'

import { BulkBar } from '../bulk-bar'
import { CandidatesTable } from '../candidates-table'
import { MoveToMenu } from '../move-to-menu'

import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage } from '@/lib/applications/pipeline'

const stage = (id: string, kind: PipelineStage['kind'], name: string): PipelineStage =>
  ({ id, key: kind, name, kind, position: 0, count: 0, final: false }) as PipelineStage

// The job's stages after Applied, as Figma's Move to stage lists them.
const STAGES = [
  stage('s-short', 'shortlisted', 'Shortlisted'),
  stage('s-int', 'interview', 'Interview'),
  stage('s-offer', 'offer', 'Offer'),
  stage('s-hired', 'hired', 'Hired'),
  stage('s-dq', 'disqualified', 'Disqualified'),
]

function applicant(id: string, name: string): Applicant {
  return {
    id,
    name,
    email: `${id}@example.test`,
    country: 'IE',
    source: 'direct',
    status: 'in_review',
    flagCount: 0,
    hasFiles: true,
    isNew: false,
    submittedAt: '2026-10-15T10:00:00Z',
    stageId: 's-short',
    followed: false,
    noteCount: 0,
    tagIds: [],
    experience: '4 yrs',
    company: 'Northwind',
    links: [],
  }
}

const ROWS = [applicant('a1', 'Amara Okafor'), applicant('a2', 'Liam Chen')]

function renderTable(
  selection?: React.ReactNode,
  props: Partial<React.ComponentProps<typeof CandidatesTable>> = {},
) {
  return render(
    <CandidatesTable
      rows={ROWS}
      stages={STAGES}
      selectedId={null}
      checked={new Set(selection ? ['a1'] : [])}
      onCheck={() => {}}
      onOpen={() => {}}
      onPick={() => {}}
      onToggleFollow={() => {}}
      onDownloadCv={() => {}}
      canDecide
      selection={selection}
      {...props}
    />,
  )
}

function bar(props: Partial<React.ComponentProps<typeof BulkBar>> = {}) {
  return (
    <BulkBar
      count={1}
      options={STAGES.map((one) => ({ stage: one, enabled: true }))}
      pending={false}
      disabled={false}
      onPick={() => {}}
      onClear={() => {}}
      onSelect={() => {}}
      onEmail={() => {}}
      onDisqualify={() => {}}
      allFollowed={false}
      onFollow={() => {}}
      allStarred={false}
      onStar={() => {}}
      {...props}
    />
  )
}

const classesOf = (el: Element | null | undefined) => (el?.className ?? '').split(/\s+/)

describe('Candidates selection bar, in the header row', () => {
  it('sits over the header row and pins with it, so the rows below it never move', () => {
    renderTable(bar(), { stickyTop: 120 })
    const region = screen.getByRole('region', { name: 'Selected candidates' })
    const slot = region.parentElement!
    // Its own slot pulls the table back up by as much, onto the header row's
    // 31px above its line, 33px in so the header's checkbox stays clickable.
    expect(classesOf(slot)).toEqual(
      expect.arrayContaining(['sticky', 'h-[31px]', '-mb-[31px]', 'ml-[33px]', 'z-[3]', 'w-fit']),
    )
    expect(slot.style.top).toBe('120px')
    expect(slot.nextElementSibling).toBe(screen.getByRole('table', { name: 'Candidates' }))
    // The header row keeps its 32px, under the bar.
    const header = within(screen.getByRole('table')).getAllByRole('row')[0]!
    expect(classesOf(header)).toContain('h-[32px]')
  })

  it('hides the column titles from sight while it shows, and keeps them for screen readers', () => {
    const { rerender } = renderTable(bar())
    const titles = screen.getAllByRole('columnheader')
    expect(titles.map((title) => title.textContent)).toEqual(
      expect.arrayContaining(['Candidate', 'Stage', 'Applied on']),
    )
    const hidden = (title: HTMLElement) =>
      classesOf(title).includes('opacity-0') ||
      [...title.querySelectorAll('span')].some(
        (span) => span.textContent === title.textContent && classesOf(span).includes('opacity-0'),
      )
    for (const title of titles) expect(hidden(title)).toBe(true)
    rerender(
      <CandidatesTable
        rows={ROWS}
        stages={STAGES}
        selectedId={null}
        checked={new Set()}
        onCheck={() => {}}
        onOpen={() => {}}
        onPick={() => {}}
        onToggleFollow={() => {}}
        onDownloadCv={() => {}}
        canDecide
      />,
    )
    expect(screen.queryByRole('region', { name: 'Selected candidates' })).toBeNull()
    for (const title of screen.getAllByRole('columnheader')) expect(hidden(title)).toBe(false)
  })

  it('has the ▾, the count in the header’s label text, and the ✕, in that order', () => {
    renderTable(bar({ count: 3 }))
    const region = screen.getByRole('region', { name: 'Selected candidates' })
    expect(classesOf(region)).toEqual(expect.arrayContaining(['h-[31px]', 'pr-[12px]']))
    expect(classesOf(region)).not.toContain('pl-[33px]')
    const count = screen.getByText('3 selected')
    const names = within(region)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label') ?? button.textContent)
    expect(names).toEqual([
      'Select candidates',
      'Clear selection',
      'Move to',
      'Email',
      'Disqualify',
      'More actions',
    ])
    expect(classesOf(count)).toEqual(
      expect.arrayContaining(['text-body-xs', 'font-medium', 'text-text-secondary']),
    )
  })

  it('has Move to, Email and Disqualify as wrapped Text buttons, as Filter and Sort are', () => {
    const onClear = vi.fn()
    renderTable(bar({ onClear }))
    const move = screen.getByRole('button', { name: 'Move to' })
    const clear = screen.getByRole('button', { name: 'Clear selection' })
    const words = ['Email', 'Disqualify'].map((name) => screen.getByRole('button', { name }))
    for (const button of [move, ...words]) {
      expect(classesOf(button)).toEqual(
        expect.arrayContaining(['group/text-button', 'p-[6px]', 'text-text-secondary']),
      )
      // Underline "never": no underline on hover.
      expect(button.innerHTML).not.toContain('group-[:hover:not(:disabled)]/text-button:underline')
    }
    // Not a filled button any more.
    for (const name of buttonClasses({ variant: 'secondary', accent: 'default', size: 'sm' })
      .split(/\s+/)
      .filter((name) => name.startsWith('bg-')))
      expect(classesOf(move)).not.toContain(name)
    expect(move).toHaveAttribute('aria-haspopup', 'listbox')
    fireEvent.click(clear)
    expect(onClear).toHaveBeenCalledTimes(1)
  })
})

describe('scrolling the table sideways', () => {
  it('pins the first column of the header and every row, and fades what slides under it', () => {
    renderTable(undefined)
    const table = screen.getByRole('table', { name: 'Candidates' })
    const [header, ...rows] = within(table).getAllByRole('row')
    expect(within(header!).getAllByRole('columnheader')[0]).toHaveClass('sticky')
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      const [first, ...others] = within(row).getAllByRole('cell')
      expect(first).toHaveClass('sticky')
      for (const cell of others) expect(cell).not.toHaveClass('sticky')
    }
    const scroller = within(table).getAllByRole('rowgroup')[1]!
    const fadeAt = (scrollLeft: number) => {
      scroller.scrollLeft = scrollLeft
      fireEvent.scroll(scroller)
      return table.style.getPropertyValue('--table-pin-fade')
    }
    // It grows with the scroll, so nothing in the next column fades at rest.
    expect(table.style.getPropertyValue('--table-pin-fade')).toBe('')
    expect(fadeAt(10)).toBe('10px')
    expect(fadeAt(400)).toBe('24px')
    expect(fadeAt(0)).toBe('0px')
  })
})

describe('the selection bar’s actions', () => {
  it('ticks a group from the ▾', () => {
    const onSelect = vi.fn()
    renderTable(bar({ onSelect }))
    fireEvent.click(screen.getByRole('button', { name: 'Select candidates' }))
    const list = within(screen.getByRole('listbox', { name: 'Select candidates' }))
    expect(list.getAllByRole('option').map((row) => row.textContent)).toEqual([
      'All',
      'New applicants',
      'Starred',
      'Following',
      'None',
    ])
    fireEvent.click(list.getByRole('option', { name: 'New applicants' }))
    expect(onSelect).toHaveBeenCalledWith('new')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('says which group is ticked', () => {
    const { unmount } = renderTable(bar({ count: 5, group: 'new' }))
    expect(screen.getByText('5 new applicants selected')).toBeInTheDocument()
    unmount()
    renderTable(bar({ count: 1, group: 'new' }))
    expect(screen.getByText('1 new applicant selected')).toBeInTheDocument()
  })

  it('emails and disqualifies, unless the person can’t decide on this job', () => {
    const onEmail = vi.fn()
    const onDisqualify = vi.fn()
    const { unmount } = renderTable(bar({ onEmail, onDisqualify }))
    fireEvent.click(screen.getByRole('button', { name: 'Email' }))
    fireEvent.click(screen.getByRole('button', { name: 'Disqualify' }))
    expect(onEmail).toHaveBeenCalledTimes(1)
    expect(onDisqualify).toHaveBeenCalledTimes(1)
    unmount()
    renderTable(bar({ disabled: true }))
    for (const name of ['Move to', 'Email', 'Disqualify'])
      expect(screen.getByRole('button', { name })).toBeDisabled()
    // Following and starring are for everyone.
    expect(screen.getByRole('button', { name: 'More actions' })).toBeEnabled()
  })

  it('follows and stars from the ⋯, or takes them off when all ticked have them', () => {
    const onFollow = vi.fn()
    const onStar = vi.fn()
    renderTable(bar({ onFollow, onStar, allStarred: true }))
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
    open()
    fireEvent.click(screen.getByRole('option', { name: 'Follow' }))
    expect(onFollow).toHaveBeenCalledWith(true)
    open()
    fireEvent.click(screen.getByRole('option', { name: 'Remove star' }))
    expect(onStar).toHaveBeenCalledWith(false)
  })
})

describe('the selection bar’s Move to list', () => {
  it('lists just the stages: no "Move to stage" header with Back, and no Add new stage', () => {
    renderTable(bar())
    fireEvent.click(screen.getByRole('button', { name: 'Move to' }))
    const list = screen.getByRole('listbox', { name: 'Move to stage' })
    const panel = list.closest('[data-floating-panel]') as HTMLElement
    expect(within(panel).queryByRole('button', { name: 'Back' })).toBeNull()
    expect(within(panel).queryByText('Move to stage')).toBeNull()
    expect(within(list).queryByRole('option', { name: 'Add new stage' })).toBeNull()
    expect(
      within(list)
        .getAllByRole('option')
        .map((row) => row.textContent),
    ).toEqual(['Shortlisted', 'Interview', 'Offer', 'Hired', 'Disqualified'])
    // One section, so no line under it.
    const [stages] = within(list).getAllByRole('group')
    expect(classesOf(stages)).not.toContain('border-b')
  })
})

describe('Candidates table header', () => {
  const selectAll = () =>
    within(screen.getAllByRole('columnheader')[0]!).getByRole('checkbox') as HTMLInputElement

  it('shows the select-all box on hover only while nothing is ticked', () => {
    renderTable(undefined, { onCheckAll: () => {} })
    const box = selectAll()
    expect(box).toHaveAccessibleName('Select all candidates')
    expect(box.checked).toBe(false)
    expect(box.getAttribute('aria-checked')).not.toBe('mixed')
    const holder = box.closest('span.inline-flex')!
    expect(classesOf(holder)).toEqual(
      expect.arrayContaining(['opacity-0', 'group-hover/table-head:opacity-100']),
    )
  })

  it('is part-ticked while some rows are, and ticks the rest', () => {
    const onCheckAll = vi.fn()
    renderTable(undefined, { checked: new Set(['a1']), onCheckAll })
    const box = selectAll()
    expect(box).toHaveAttribute('aria-checked', 'mixed')
    expect(classesOf(box.closest('span.inline-flex'))).toContain('opacity-100')
    fireEvent.click(box)
    expect(onCheckAll).toHaveBeenCalledWith(true)
  })

  it('is ticked when every row is, and unticks them all', () => {
    const onCheckAll = vi.fn()
    renderTable(undefined, { checked: new Set(['a1', 'a2']), onCheckAll })
    const box = selectAll()
    expect(box.checked).toBe(true)
    expect(box).toHaveAccessibleName('Clear selection')
    fireEvent.click(box)
    expect(onCheckAll).toHaveBeenCalledWith(false)
  })

  it('keeps the 17px space when there is no select-all', () => {
    renderTable()
    expect(within(screen.getAllByRole('columnheader')[0]!).queryByRole('checkbox')).toBeNull()
  })

  it('puts its box flush, in line with the rows’ boxes, and "Candidate" 4px on', () => {
    renderTable(undefined, { onCheckAll: () => {} })
    const cell = screen.getAllByRole('columnheader')[0]!
    expect(classesOf(cell)).toEqual(expect.arrayContaining(['gap-[4px]', 'pr-[2px]']))
    expect(classesOf(cell)).not.toContain('px-[2px]')
    // The row's lead cell: its box flush, the name 4px on.
    const lead = within(screen.getAllByRole('row')[1]!).getAllByRole('cell')[0]!
    expect(classesOf(lead)).toContain('gap-[4px]')
  })

  it('pins the header row under the toolbar, in its own sideways scroller kept in step', () => {
    renderTable(undefined, { stickyTop: 96 })
    const [head, body] = within(screen.getByRole('table')).getAllByRole('rowgroup')
    expect(classesOf(head)).toEqual(
      expect.arrayContaining(['sticky', 'overflow-x-auto', 'bg-bg-secondary']),
    )
    expect(head!.style.top).toBe('96px')
    expect(head).toHaveAttribute('tabindex', '-1')
    expect(classesOf(body)).toContain('overflow-x-auto')
    // The rows lead: scrolling them moves the header.
    fireEvent.wheel(body!)
    body!.scrollLeft = 40
    fireEvent.scroll(body!)
    expect(head!.scrollLeft).toBe(40)
    // And the other way.
    fireEvent.wheel(head!)
    head!.scrollLeft = 10
    fireEvent.scroll(head!)
    expect(body!.scrollLeft).toBe(10)
  })
})

describe('Move to stage list, as in Figma 11747:1028505', () => {
  function openMenu(props: Partial<React.ComponentProps<typeof MoveToMenu>> = {}) {
    function Harness() {
      const [open, setOpen] = React.useState(false)
      return (
        <MoveToMenu
          open={open}
          onOpenChange={setOpen}
          options={STAGES.map((one) => ({ stage: one, enabled: one.kind !== 'offer' }))}
          onPick={() => {}}
          disabled={false}
          {...props}
        />
      )
    }
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Move to' }))
    return screen.getByRole('listbox', { name: 'Move to stage' })
  }

  it('is 190px wide, with a small header and Back', () => {
    const list = openMenu()
    const panel = list.closest('[data-floating-panel]') as HTMLElement
    expect(panel.style.width).toBe('190px')
    expect(within(panel).getByText('Move to stage')).toHaveClass('text-body-xs')
    expect(within(panel).getByRole('button', { name: 'Back' })).toBeInTheDocument()
  })

  it('lists the stages in a section with a line under it, then Add new stage', () => {
    const list = openMenu({ onAddStage: () => {} })
    const [stages, add] = within(list).getAllByRole('group')
    expect(classesOf(stages)).toEqual(
      expect.arrayContaining(['border-b', 'border-border-transparent-light']),
    )
    expect(
      within(stages!)
        .getAllByRole('option')
        .map((row) => row.textContent),
    ).toEqual(['Shortlisted', 'Interview', 'Offer', 'Hired', 'Disqualified'])
    expect(classesOf(add)).not.toContain('border-b')
    expect(within(add!).getByRole('option')).toHaveTextContent('Add new stage')
  })

  it('draws each stage as a 24px row with its 14px avatar; Interview is the calendar', () => {
    const list = openMenu()
    for (const [name, icon] of [
      ['Shortlisted', 'bolt-solid'],
      ['Interview', 'calendar-solid'],
      ['Offer', 'briefcase-solid'],
      ['Hired', 'check-circle-solid'],
      ['Disqualified', 'minus-circle-solid'],
    ] as const) {
      const row = within(list).getByRole('option', { name })
      expect(row).toHaveClass('h-[24px]')
      const slot = row.querySelector('[data-list-item-icon]') as HTMLElement
      expect(slot.style.width).toBe('14px')
      expect(slot.style.height).toBe('14px')
      expect(slot.innerHTML).toContain(`/dashboard/icons/${icon}.svg`)
    }
  })

  it('draws Add new stage with the 13px plus, and greys it out when it can’t be used', () => {
    const list = openMenu()
    const add = within(list).getByRole('option', { name: 'Add new stage' })
    const slot = add.querySelector('[data-list-item-icon]') as HTMLElement
    expect(classesOf(slot)).toContain('size-[13px]')
    expect(slot.innerHTML).toContain('/dashboard/icons/plus-solid.svg')
    expect(add).toHaveAttribute('aria-disabled', 'true')
  })

  it('picks a stage and closes; a stage it can’t reach is disabled', () => {
    const onPick = vi.fn()
    const list = openMenu({ onPick })
    expect(within(list).getByRole('option', { name: 'Offer' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    fireEvent.click(within(list).getByRole('option', { name: 'Interview' }))
    expect(onPick).toHaveBeenCalledWith(STAGES[1])
    expect(screen.queryByRole('listbox', { name: 'Move to stage' })).toBeNull()
  })

  it('opens the add-a-stage form from Add new stage', () => {
    const onAddStage = vi.fn()
    const list = openMenu({ onAddStage })
    fireEvent.click(within(list).getByRole('option', { name: 'Add new stage' }))
    expect(onAddStage).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('listbox', { name: 'Move to stage' })).toBeNull()
  })

  it('keeps the panel’s Move to Primary blue', () => {
    openMenu()
    const move = screen.getByRole('button', { name: 'Move to' })
    for (const name of buttonClasses({ variant: 'primary', accent: 'blue', size: 'sm' }).split(
      /\s+/,
    ))
      expect(classesOf(move)).toContain(name)
  })
})
