import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  CandidateRowMenu,
  type CandidateRowMenuProps,
} from '@/components/applications/candidate-row-menu'

import type { Applicant } from '@/lib/applications/api'
import type { PipelineStage } from '@/lib/applications/pipeline'

afterEach(cleanup)

const ROW: Applicant = {
  id: 'a-1',
  name: 'Xavier Moreau',
  email: 'xavier@example.com',
  country: 'France',
  source: 'Careers page',
  status: 'received',
  flagCount: 0,
  hasFiles: true,
  isNew: true,
  submittedAt: '2026-12-20',
  stageId: 's-applied',
  followed: false,
  noteCount: 0,
  tagIds: [],
  experience: '',
  company: '',
  links: [],
}

const stage = (id: string, name: string, kind: PipelineStage['kind'], position: number) => ({
  id,
  key: id,
  name,
  kind,
  position,
  count: 0,
  final: kind === 'hired' || kind === 'disqualified',
})

const STAGES: PipelineStage[] = [
  stage('s-applied', 'Applied', 'applied', 0),
  stage('s-short', 'Shortlisted', 'shortlisted', 1),
  stage('s-interview', 'Interview', 'interview', 2),
  stage('s-disq', 'Disqualified', 'disqualified', 3),
]

function renderMenu(
  overrides: Partial<CandidateRowMenuProps> = {},
  { pointer = false }: { pointer?: boolean } = {},
) {
  const props: CandidateRowMenuProps = {
    row: ROW,
    stages: STAGES,
    onView: vi.fn(),
    onPick: vi.fn(),
    onAddNote: vi.fn(),
    onCompose: vi.fn(),
    onSchedule: vi.fn(),
    onToggleFollow: vi.fn(),
    onDownloadCv: vi.fn(),
    canDecide: true,
    ...overrides,
  }
  render(<CandidateRowMenu {...props} />)
  const trigger = screen.getByRole('button', { name: 'More actions for Xavier Moreau' })
  trigger.focus()
  // Enter on the button is a click with no pointer (detail 0); a mouse click has detail 1.
  fireEvent.click(trigger, { detail: pointer ? 1 : 0 })
  return { props, trigger }
}

const focused = () => document.activeElement
const press = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key })
const option = (name: string) => screen.getByRole('option', { name })
/** The row the keys have highlighted: the focused list points at it. */
function highlighted(): string | null {
  const id = document.activeElement?.getAttribute('aria-activedescendant')
  return id ? (document.getElementById(id)?.textContent ?? null) : null
}

describe('the candidate row menu', () => {
  it('has Figma’s rows, in order, with Delete candidate after a line', () => {
    renderMenu()
    const groups = screen.getAllByRole('group')
    expect(groups).toHaveLength(2)
    expect(
      within(groups[0]!)
        .getAllByRole('option')
        .map((row) => row.textContent),
    ).toEqual([
      'View candidate',
      'Send email',
      'Schedule interview',
      'Move to stage',
      'Disqualify',
      'Add note',
      'Follow',
      'Download CV',
    ])
    // No endpoint deletes an application yet.
    expect(within(groups[1]!).getByRole('option', { name: 'Delete candidate' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('needs a decider for Send email, Schedule interview, Move to stage and Disqualify', () => {
    renderMenu({ canDecide: false })
    for (const name of ['Send email', 'Schedule interview', 'Move to stage', 'Disqualify'])
      expect(option(name)).toHaveAttribute('aria-disabled', 'true')
    for (const name of ['View candidate', 'Add note', 'Follow', 'Download CV'])
      expect(option(name)).toHaveAttribute('aria-disabled', 'false')
  })

  it('Move to stage lists the stages beside the menu, then Add new stage for someone who can add one', () => {
    const onAddStage = vi.fn()
    renderMenu({ onAddStage }, { pointer: true })
    fireEvent.click(option('Move to stage'))
    const stages = screen.getByRole('listbox', { name: 'Move to stage' })
    // Beside the actions, not in their place (the user's call, 21 Dec).
    expect(screen.getByRole('listbox', { name: 'Actions for Xavier Moreau' })).toBeInTheDocument()
    expect(
      within(stages)
        .getAllByRole('option')
        .map((row) => row.textContent),
    ).toEqual(['Shortlisted', 'Interview', 'Disqualified', 'Add new stage'])
    expect(within(stages).queryByRole('button', { name: 'Back' })).toBeNull()
    fireEvent.click(within(stages).getByRole('option', { name: 'Add new stage' }))
    expect(onAddStage).toHaveBeenCalledOnce()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('Add new stage is disabled for someone who cannot add stages', () => {
    renderMenu({}, { pointer: true })
    fireEvent.click(option('Move to stage'))
    expect(option('Add new stage')).toHaveAttribute('aria-disabled', 'true')
  })

  it('opens the stages when the pointer reaches Move to stage, and closes them on another row', () => {
    renderMenu({}, { pointer: true })
    const actions = screen.getByRole('listbox', { name: 'Actions for Xavier Moreau' })
    fireEvent.pointerMove(option('Move to stage'), { pointerType: 'mouse' })
    expect(screen.getByRole('listbox', { name: 'Move to stage' })).toBeInTheDocument()
    // Reaching it doesn't take focus from the actions.
    expect(focused()).toBe(actions)
    fireEvent.pointerMove(option('Add note'), { pointerType: 'mouse' })
    expect(screen.queryByRole('listbox', { name: 'Move to stage' })).toBeNull()
  })

  it('takes the jobs menu sizes: 220px wide, 28px rows', () => {
    renderMenu({}, { pointer: true })
    const panel = screen
      .getByRole('listbox', { name: 'Actions for Xavier Moreau' })
      .closest<HTMLElement>('[data-floating-panel]')
    expect(panel?.style.width).toBe('220px')
    for (const row of screen.getAllByRole('option')) expect(row.className).toContain('h-[28px]!')
  })
})

describe('the candidate row menu from the keyboard', () => {
  it('opened from the keyboard, focuses the list on its first row, and names it', () => {
    const { trigger } = renderMenu()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(focused()).toBe(screen.getByRole('listbox', { name: 'Actions for Xavier Moreau' }))
    expect(highlighted()).toBe('View candidate')
  })

  it('opened with the pointer, highlights nothing until a key is pressed', () => {
    renderMenu({}, { pointer: true })
    expect(highlighted()).toBeNull()
    press('ArrowDown')
    expect(highlighted()).toBe('View candidate')
  })

  it('↑ and ↓ move the highlight, skip disabled rows, and wrap', () => {
    // A viewer can't decide, so Send email to Disqualify are disabled.
    renderMenu({ canDecide: false })
    press('ArrowDown')
    expect(highlighted()).toBe('Add note')
    press('ArrowDown')
    expect(highlighted()).toBe('Follow')
    press('ArrowDown')
    expect(highlighted()).toBe('Download CV')
    // Delete candidate is disabled, so ↓ wraps to the top.
    press('ArrowDown')
    expect(highlighted()).toBe('View candidate')
    press('ArrowUp')
    expect(highlighted()).toBe('Download CV')
  })

  it('Home and End jump to the first and last rows', () => {
    renderMenu()
    press('End')
    expect(highlighted()).toBe('Download CV')
    press('Home')
    expect(highlighted()).toBe('View candidate')
  })

  it('→ opens Move to stage on its first stage, and ← comes back to it', () => {
    renderMenu()
    press('ArrowDown')
    press('ArrowDown')
    press('ArrowDown')
    expect(highlighted()).toBe('Move to stage')
    press('ArrowRight')
    expect(focused()).toBe(screen.getByRole('listbox', { name: 'Move to stage' }))
    expect(highlighted()).toBe('Shortlisted')
    press('ArrowLeft')
    expect(focused()).toBe(screen.getByRole('listbox', { name: 'Actions for Xavier Moreau' }))
    expect(highlighted()).toBe('Move to stage')
  })

  it('Enter opens Move to stage, and Enter on a stage moves the candidate', () => {
    const { props } = renderMenu()
    press('End')
    press('Home')
    for (let step = 0; step < 3; step += 1) press('ArrowDown')
    press('Enter')
    expect(highlighted()).toBe('Shortlisted')
    press('ArrowDown')
    press('Enter')
    expect(props.onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 's-interview' }))
  })

  it('Escape closes it and puts focus back on the ··· button', () => {
    const { trigger } = renderMenu()
    press('ArrowDown')
    press('Escape')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(focused()).toBe(trigger)
  })

  it('Tab closes it from the ··· button, so the next Tab stop is the one after it', () => {
    const { trigger } = renderMenu()
    press('Tab')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(focused()).toBe(trigger)
  })

  it('after an action, focus goes back to the ··· button', () => {
    const { props, trigger } = renderMenu()
    fireEvent.click(option('Add note'))
    expect(props.onAddNote).toHaveBeenCalledOnce()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(focused()).toBe(trigger)
  })
})
