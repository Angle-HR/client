// The text links' "→": drawn as Inter Medium's arrow, since the Inter we load
// has no "→" and browsers fell back to Arial's.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { StepLoginEmail } from '@/components/auth/steps/step-login-email'
import { TextArrow, TextButton } from '@/components/ui'

afterEach(cleanup)

describe('TextArrow', () => {
  it('takes the glyph’s advance and sits on the baseline, in em so it follows the text', () => {
    const { container } = render(<TextArrow />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    // Inter Medium: advance 1954 of 2048 units = 0.9541em.
    expect(svg.getAttribute('class')).toContain('w-[0.9541em]')
    expect(svg.getAttribute('class')).toContain('h-[0.6626em]')
    expect(svg.getAttribute('class')).toContain('align-[-0.0131em]')
    // The viewBox is that advance at 13px (12.4033px), around Figma's outline.
    expect(svg.getAttribute('viewBox')).toBe('45.927 1.38959 12.4033 8.61431')
    expect(svg.querySelector('path')?.getAttribute('fill')).toBe('currentColor')
  })

  it('leaves the link’s name as its words', () => {
    render(
      <TextButton href="/signup" size="md" bold>
        Signup <TextArrow />
      </TextButton>,
    )
    expect(screen.getByRole('link', { name: 'Signup' })).toHaveAttribute('href', '/signup')
  })

  it('replaces the "→" character on the sign-in page', () => {
    const { container } = render(<StepLoginEmail onContinue={() => {}} />)
    const link = screen.getByRole('link', { name: 'Signup' })
    expect(link.textContent).not.toContain('→')
    expect(link.querySelector('svg')).not.toBeNull()
    expect(container.textContent).not.toContain('→')
  })
})
