import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FaqSection } from '@/components/open-hr/faq-section'
import { scrollToHeroForm } from '@/components/open-hr/scroll-to-hero-form'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('landing page motion', () => {
  it('keeps every answer closed while the page loads, with no height set by script', () => {
    const { container } = render(<FaqSection />)
    const answers = [...container.querySelectorAll<HTMLElement>('.faq-answer')]
    expect(answers.length).toBeGreaterThan(0)
    for (const answer of answers) {
      expect(answer).toHaveClass('grid-rows-[0fr]', 'opacity-0')
      expect(answer.style.height).toBe('')
    }
  })

  it('opens an answer and closes it again', () => {
    render(<FaqSection />)
    const question = screen.getByRole('button', { name: 'Is there a free tier?' })
    const answer = question.parentElement!.querySelector('.faq-answer')!
    fireEvent.click(question)
    expect(answer).toHaveClass('grid-rows-[1fr]', 'opacity-100')
    fireEvent.click(question)
    expect(answer).toHaveClass('grid-rows-[0fr]', 'opacity-0')
  })

  it.each([
    [true, 'auto'],
    [false, 'smooth'],
  ])('goes to the email field, reduced motion %s: %s', (matches, behavior) => {
    vi.stubGlobal('matchMedia', () => ({ matches }))
    render(<input id="hero-email" />)
    const input = document.getElementById('hero-email')!
    input.scrollIntoView = vi.fn()
    scrollToHeroForm()
    expect(input.scrollIntoView).toHaveBeenCalledWith({ behavior, block: 'center' })
  })
})
