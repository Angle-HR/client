import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { JobTeamAvatars } from '../create/job-team-avatars'

import type { HeaderMember } from '@/lib/jobs/publish-step'

const TEAM: HeaderMember[] = [
  { id: 'u1', name: 'Jerry Demo', level: 'manage' },
  { id: 'u2', name: 'Bob Okafor', level: 'review' },
  { id: 'u3', name: 'Diana Reyes', level: 'view' },
]

const tip = () => document.querySelector<HTMLElement>('[data-hover-tooltip]')

function hover(letter: string, left: number): HTMLElement {
  const trigger = screen.getByText(letter).closest<HTMLElement>('[data-has-tooltip]')!
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
    top: 100,
    bottom: 120,
    left,
    width: 20,
  } as DOMRect)
  fireEvent.pointerOver(trigger)
  return trigger
}

describe('Job team avatars (Figma 9270:377327, 9270:377328)', () => {
  it('names the face under the pointer, with their access', () => {
    render(<JobTeamAvatars team={TEAM} />)
    expect(tip()).toBeNull()
    const jerry = hover('J', 200)
    expect(tip()).toHaveTextContent('Jerry DemoCan manage')
    fireEvent.pointerOut(jerry)
    expect(tip()).toBeNull()
    hover('B', 214)
    expect(tip()).toHaveTextContent('Bob OkaforCan Review')
  })

  it("draws Figma's Large tooltip, arrow up, 8.5px under the middle of the face", () => {
    render(<JobTeamAvatars team={TEAM} />)
    hover('B', 214)
    const shape = tip()!.querySelector('[data-size]')
    expect(shape).toHaveAttribute('data-size', 'large')
    expect(shape).toHaveAttribute('data-direction', 'top')
    expect(tip()!.style.top).toBe('128.5px')
    expect(tip()!.style.left).toBe('224px')
  })

  it('shows everyone up to four, 28.5px from Save as draft, and names the whole team for screen readers', () => {
    render(<JobTeamAvatars team={TEAM} />)
    const team = screen.getByRole('img', {
      name: 'Team: Jerry Demo, Can manage; Bob Okafor, Can Review; Diana Reyes, Can view',
    })
    expect(team.querySelectorAll('[data-has-tooltip]')).toHaveLength(3)
    // The header's own 10px gap makes up the rest.
    expect(team.className).toContain('mr-[18.5px]')
  })

  it('not in Figma: past four faces, a "more" tile names the rest', () => {
    const extra = ['Alice Morgan', 'Lucas Chen', 'Sam Lee'].map((name) => ({
      id: name,
      name,
      level: 'view' as const,
    }))
    render(<JobTeamAvatars team={[...TEAM, ...extra]} />)
    const triggers = [...document.querySelectorAll('[data-has-tooltip]')]
    expect(triggers).toHaveLength(5)
    expect(triggers[4]!.closest('[data-avatar-stack-more]')).toBeTruthy()
    fireEvent.pointerOver(triggers[4]!)
    expect(tip()).toHaveTextContent('2 moreLucas Chen, Sam Lee')
  })

  it('draws nothing without a team', () => {
    const { container } = render(<JobTeamAvatars team={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
