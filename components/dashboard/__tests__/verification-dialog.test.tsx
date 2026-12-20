// Figma's "Verification in progress" dialog (6138:44126).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { VerificationDialog } from '@/components/dashboard/verification-dialog'

afterEach(cleanup)

describe('VerificationDialog', () => {
  it('renders nothing while closed', () => {
    render(<VerificationDialog open={false} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('is Figma’s 584 × 362 card on bg/primary, content in a centred 291px column', () => {
    render(<VerificationDialog open onClose={vi.fn()} />)
    const dialog = screen.getByRole('dialog', { name: 'Verification in progress' })
    for (const cls of [
      'w-[584px]',
      'h-[362px]',
      'rounded-lg-12',
      'bg-bg-primary',
      'items-center',
      'justify-center',
    ]) {
      expect(dialog.className).toContain(cls)
    }
    // No title bar and no inner white card, unlike the Modal.
    expect(dialog.querySelector('.bg-bg-secondary')).toBeNull()

    const column = screen.getByRole('heading', { name: 'Verification in progress' }).parentElement!
    expect(column.className).toContain('w-[291px]')
    expect(column.className).toContain('gap-[16px]')

    expect(screen.getByRole('heading').className).toContain('text-body-m')
    expect(screen.getByRole('heading').className).toContain('font-semibold')
    const note = screen.getByText("We're reviewing your details and will follow up shortly.")
    expect(note.className).toContain('text-body-s')
    expect(note.className).toContain('text-text-secondary')
  })

  // The square's outline: 29.59px at 7.205px with 6px corners, 108.06px round.
  const OUTLINE_PX = 4 * (29.59 - 2 * 6) + 2 * Math.PI * 6

  function loaderOutline(): Element {
    render(<VerificationDialog open onClose={vi.fn()} />)
    return screen.getByRole('dialog').querySelector('svg path[stroke]')!
  }

  it('draws the loader in its outlined square', () => {
    const outline = loaderOutline()
    // Clockwise round the square, starting on its top edge.
    expect(outline.getAttribute('d')).toMatch(
      /^M[\d.]+ 7\.205H30\.795A6 6 0 0 1 36\.795 13\.205V30\.795A6 6 0 0 1 30\.795 36\.795H13\.205A6 6 0 0 1 7\.205 30\.795V13\.205A6 6 0 0 1 13\.205 7\.205Z$/,
    )
    expect(outline.getAttribute('stroke-width')).toBe('0.5')
    // Not in Figma (text/Secondary there): text/Tetiary, the designer's change.
    expect(outline.closest('svg')!.getAttribute('class')).toContain('text-text-tertiary')
    expect(outline.closest('svg')!.getAttribute('class')).not.toContain('text-text-secondary')
    // Pixels, not pathLength: Chrome sizes pathLength dashes from a rougher
    // length for the arcs, which threw the last dashes off by almost a pixel.
    expect(outline.hasAttribute('pathLength')).toBe(false)
  })

  it('spaces the dashes evenly, with no seam where the outline starts', () => {
    const outline = loaderOutline()
    const [on = NaN, off = NaN] = outline.getAttribute('stroke-dasharray')!.split(' ').map(Number)
    const offset = Number(outline.getAttribute('stroke-dashoffset'))
    const startX = Number(outline.getAttribute('d')!.match(/^M([\d.]+)/)![1])

    // Dashes and gaps the same length, each within 0.1px of Figma's 1.4px.
    expect(on).toBe(off)
    expect(Math.abs(on - 1.4)).toBeLessThan(0.1)

    // Whole dash-and-gap pairs round the outline, the same number on each of
    // the four sides, so the last dash never runs into the first.
    const pairs = Math.round(OUTLINE_PX / (on + off))
    expect(pairs % 4).toBe(0)
    // What's left over where the outline closes: under a hundredth of a pixel.
    expect(Math.abs(OUTLINE_PX - pairs * (on + off))).toBeLessThan(0.01)

    // It starts in the middle of a gap (a dash and a half into the pattern), so
    // a rounding error can only change that gap, never split a dash.
    expect(offset).toBeCloseTo(on * 1.5, 3)

    // That gap is the one just right of a dash centred on the top's middle
    // (x = 22), so every side and corner has a dash at its middle.
    expect(startX - on).toBeCloseTo(22, 3)
  })

  it('turns the loader', () => {
    render(<VerificationDialog open onClose={vi.fn()} />)
    const spinner = screen.getByRole('dialog').querySelector('[data-spinner]')!
    expect(spinner.getAttribute('class')).toContain('animate-spin-slow')
    // Figma's dual spinner, not the sidebar's ring: ten dots.
    expect(spinner.querySelectorAll('path')).toHaveLength(10)
  })

  it('fades the loader in a gradient, brightest at the dot that leads the turn (Not in Figma)', () => {
    render(<VerificationDialog open onClose={vi.fn()} />)
    const dots = [...screen.getByRole('dialog').querySelectorAll('[data-spinner] path')]
    // Each dot mixes the text colour into text/Tetiary by its own share.
    const mix = dots.map((dot) => {
      expect(dot.getAttribute('class')).toBe(
        'fill-[color-mix(in_oklab,currentColor_var(--dot-mix),var(--color-text-tertiary))]',
      )
      return parseFloat((dot as SVGElement).style.getPropertyValue('--dot-mix'))
    })
    // From all text colour to all text/Tetiary, in even steps.
    expect(mix[0]).toBe(100)
    expect(mix.at(-1)).toBe(0)
    const step = 100 / (dots.length - 1)
    mix.slice(1).forEach((m, i) => expect(mix[i]! - m).toBeCloseTo(step, 1))

    // Each dot sits 36° anticlockwise of the one before, so as the spinner
    // turns clockwise the brightest dot leads and the dimmer ones trail it.
    const bearing = (d: string) => {
      const n = d.match(/-?[\d.]+/g)!.map(Number)
      let x = 0
      let y = 0
      for (let i = 0; i < n.length; i += 2) {
        x += n[i]!
        y += n[i + 1]!
      }
      const pairs = n.length / 2
      // Clockwise from the top, round the 17px box's centre.
      return (Math.atan2(x / pairs - 8.5, 8.5 - y / pairs) * 180) / Math.PI
    }
    const bearings = dots.map((dot) => bearing(dot.getAttribute('d')!))
    bearings.slice(1).forEach((b, i) => {
      const anticlockwise = (((bearings[i]! - b) % 360) + 360) % 360
      expect(anticlockwise).toBeGreaterThan(30)
      expect(anticlockwise).toBeLessThan(42)
    })
  })

  it('closes from the close button, Escape and the scrim', () => {
    const onClose = vi.fn()
    render(<VerificationDialog open onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(document.querySelector('div[aria-hidden="true"].fixed')!)
    expect(onClose).toHaveBeenCalledTimes(3)
  })
})
