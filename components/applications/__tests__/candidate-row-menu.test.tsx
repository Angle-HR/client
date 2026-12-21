import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

function renderMenu(overrides: Partial<CandidateRowMenuProps> = {}) {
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
  fireEvent.click(trigger)
  return { props, trigger }
}

const focused = () => document.activeElement
const press = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key })
const item = (name: string) => screen.getByRole('menuitem', { name })

describe('the candidate row menu from the keyboard', () => {
  it('moves focus to the first item when it opens, and names the menu', () => {
    const { trigger } = renderMenu()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menu', { name: 'Actions for Xavier Moreau' })).toBeInTheDocument()
    expect(focused()).toBe(item('View profile'))
  })

  it('↑ and ↓ move between items, skip disabled ones, and wrap', () => {
    // A viewer can't decide, so Send email to Disqualify are disabled.
    renderMenu({ canDecide: false })
    press('ArrowDown')
    expect(focused()).toBe(item('Add note'))
    press('ArrowDown')
    expect(focused()).toBe(item('Follow'))
    press('ArrowDown')
    expect(focused()).toBe(item('Download CV'))
    // Delete candidate is disabled, so ↓ wraps to the top.
    press('ArrowDown')
    expect(focused()).toBe(item('View profile'))
    press('ArrowUp')
    expect(focused()).toBe(item('Download CV'))
  })

  it('Home and End jump to the first and last items', () => {
    renderMenu()
    press('End')
    expect(focused()).toBe(item('Download CV'))
    press('Home')
    expect(focused()).toBe(item('View profile'))
  })

  it('→ opens Move to stage on its first stage, and ← comes back to it', () => {
    renderMenu()
    item('Move to stage').focus()
    press('ArrowRight')
    expect(focused()).toBe(item('Shortlisted'))
    press('ArrowUp')
    expect(focused()).toBe(item('Back'))
    press('ArrowLeft')
    expect(focused()).toBe(item('Move to stage'))
  })

  it('choosing a stage from the keyboard moves the candidate', () => {
    const { props } = renderMenu()
    item('Move to stage').focus()
    press('ArrowRight')
    press('ArrowDown')
    fireEvent.click(focused() as HTMLElement)
    expect(props.onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 's-interview' }))
  })

  it('Escape closes it and puts focus back on the ··· button', () => {
    const { trigger } = renderMenu()
    press('ArrowDown')
    press('Escape')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(focused()).toBe(trigger)
  })

  it('Tab closes it from the ··· button, so the next Tab stop is the one after it', () => {
    const { trigger } = renderMenu()
    press('Tab')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(focused()).toBe(trigger)
  })

  it('after an action, focus goes back to the ··· button', () => {
    const { props, trigger } = renderMenu()
    fireEvent.click(item('Add note'))
    expect(props.onAddNote).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(focused()).toBe(trigger)
  })
})
