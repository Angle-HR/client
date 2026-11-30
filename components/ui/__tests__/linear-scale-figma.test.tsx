import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { LinearScale, LinearSelectionItem } from '../linear-scale'
import {
  LINEAR_SCALE_ROW,
  LINEAR_SELECTION_BOX,
  LINEAR_SELECTION_COLOURS,
  LINEAR_SELECTION_MOTION,
  LINEAR_SELECTION_SHADOW,
  LINEAR_SELECTION_STATES,
  type LinearSelectionState,
} from '../linear-scale/linear-selection-item.figma'

const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const shadows = readFileSync(join(process.cwd(), 'styles/design-system/shadows.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

const STATES = Object.keys(LINEAR_SELECTION_STATES) as LinearSelectionState[]

/** The state's fill and its stroke (an inset shadow) with the shadow, as Figma has them. */
function look(state: LinearSelectionState, stroke: number = LINEAR_SELECTION_BOX.stroke) {
  const spec = LINEAR_SELECTION_STATES[state]
  const inset = `inset_0_0_0_${stroke}px_var(--color-${spec.stroke})`
  return [
    `bg-${spec.bg}`,
    `shadow-[${inset}${spec.shadow ? `,var(--${LINEAR_SELECTION_SHADOW})` : ''}]`,
  ]
}

/** The box (the label) of a rendered item. */
const box = (container: HTMLElement) => container.querySelector('label') as HTMLElement

describe('Linear selection item: the box', () => {
  it('is 34 × 36, 8px corners, no padding, centres its text and clips', () => {
    const { container } = render(<LinearSelectionItem name="n">2</LinearSelectionItem>)
    const c = classes(box(container))
    expect(c).toEqual(
      expect.arrayContaining([
        `h-[${LINEAR_SELECTION_BOX.height}px]`,
        `w-[${LINEAR_SELECTION_BOX.width}px]`,
        `rounded-sm-${LINEAR_SELECTION_BOX.radius}`,
        'items-center',
        'justify-center',
        'overflow-clip',
      ]),
    )
    expect(c.some((x) => /^p[xytrbl]?-/.test(x))).toBe(false)
  })

  it('shows its text in Inter/Body/L/Medium, trimmed to cap height, text/primary', () => {
    render(<LinearSelectionItem name="n">2</LinearSelectionItem>)
    const text = screen.getByText('2')
    expect(classes(text)).toEqual(
      expect.arrayContaining([
        'text-body-l',
        'font-medium',
        'text-trim-cap',
        'text-center',
        `text-${LINEAR_SELECTION_BOX.text}`,
      ]),
    )
  })

  it('is a radio named by its text', () => {
    render(<LinearSelectionItem name="n">7</LinearSelectionItem>)
    expect(screen.getByRole('radio', { name: '7' })).toBeTruthy()
  })
})

describe('Linear selection item: every Figma state, pinned', () => {
  for (const state of STATES) {
    it(`${LINEAR_SELECTION_STATES[state].figma}`, () => {
      const { container } = render(
        <LinearSelectionItem name="n" state={state} readOnly>
          2
        </LinearSelectionItem>,
      )
      const el = box(container)
      const c = classes(el)
      expect(el.dataset.state).toBe(state)
      expect(c).toEqual(expect.arrayContaining(look(state)))
      // Exactly one fill and one shadow, nothing live while pinned.
      expect(c.filter((x) => x.startsWith('bg-'))).toEqual([look(state)[0]])
      expect(c.filter((x) => x.startsWith('shadow-'))).toEqual([look(state)[1]])
      expect(c.filter((x) => x.startsWith('hover:') || x.startsWith('transition'))).toEqual([])
    })
  }

  it('Active/Pressed with live = yes has a 1px stroke', () => {
    const { container } = render(
      <LinearSelectionItem name="n" state="active" live readOnly>
        2
      </LinearSelectionItem>,
    )
    const c = classes(box(container))
    expect(c).toEqual(expect.arrayContaining(look('active', LINEAR_SELECTION_BOX.liveStroke)))
    expect(c.filter((x) => x.startsWith('shadow-'))).toHaveLength(1)
  })

  it('live does nothing outside Active/Pressed (Figma only has it there)', () => {
    const { container } = render(
      <LinearSelectionItem name="n" state="rest" live readOnly>
        2
      </LinearSelectionItem>,
    )
    expect(classes(box(container))).toEqual(expect.arrayContaining(look('rest')))
  })
})

describe('Linear selection item: live states', () => {
  it('at rest: Place-holder, Hover under the pointer entering with Ease in, leaving in 100ms Ease out', () => {
    const { container } = render(<LinearSelectionItem name="n">2</LinearSelectionItem>)
    const el = box(container)
    const c = classes(el)
    expect(el.dataset.state).toBe('rest')
    expect(c).toEqual(expect.arrayContaining(look('rest')))
    expect(c).toEqual(
      expect.arrayContaining([
        ...look('hover').map((x) => `hover:${x}`),
        `hover:${LINEAR_SELECTION_MOTION.hover.easing}`,
        'transition-[background-color,box-shadow]',
        `duration-${LINEAR_SELECTION_MOTION.leave.duration}`,
        LINEAR_SELECTION_MOTION.leave.easing,
        'motion-reduce:transition-none',
      ]),
    )
  })

  it('checked: Active/Pressed, reached in 100ms Ease out, and no Hover over it', () => {
    const { container } = render(
      <LinearSelectionItem name="n" checked readOnly>
        2
      </LinearSelectionItem>,
    )
    const el = box(container)
    const c = classes(el)
    expect(el.dataset.state).toBe('active')
    expect(c).toEqual(expect.arrayContaining(look('active')))
    expect(c).toContain(LINEAR_SELECTION_MOTION.select.easing)
    expect(c.filter((x) => x.startsWith('hover:'))).toEqual([])
  })

  it('disabled: Disabled, even if checked, with no Hover and no focus ring', () => {
    const { container } = render(
      <LinearSelectionItem name="n" disabled checked readOnly>
        2
      </LinearSelectionItem>,
    )
    const el = box(container)
    const c = classes(el)
    expect(el.dataset.state).toBe('disabled')
    expect(c).toEqual(expect.arrayContaining([...look('disabled'), 'cursor-not-allowed']))
    expect(c.filter((x) => x.startsWith('hover:') || x.includes('focus-visible'))).toEqual([])
    expect(screen.getByRole('radio')).toHaveProperty('disabled', true)
  })

  it('nothing Figma lacks, except the labelled keyboard focus ring', () => {
    const { container } = render(<LinearSelectionItem name="n">2</LinearSelectionItem>)
    const c = classes(box(container))
    expect(c.filter((x) => /(^|:)(ring|opacity|border)(-|$)/.test(x))).toEqual([])
    // Not in Figma: a 1px ring 2px outside, on keyboard focus only.
    expect(c.filter((x) => x.includes('focus'))).toEqual([
      'has-[:focus-visible]:outline-solid',
      'has-[:focus-visible]:outline-1',
      'has-[:focus-visible]:outline-offset-2',
      'has-[:focus-visible]:outline-bg-selection-controls-selected',
    ])
  })
})

describe('Linear selection item: tokens', () => {
  const used = new Set(
    STATES.flatMap((s) => [LINEAR_SELECTION_STATES[s].bg, LINEAR_SELECTION_STATES[s].stroke]),
  )

  it.each([...used])('%s exists in tokens.css and globals.css', (token) => {
    expect(tokens).toMatch(new RegExp(`--${token}:`))
    expect(globals).toMatch(new RegExp(`--color-${token}:`))
  })

  it('every token used has its Figma values written down', () => {
    for (const token of used) expect(LINEAR_SELECTION_COLOURS[token]).toBeDefined()
  })

  it('the x-small shadow is Figma’s: y 0.5, blur 1, black 8%', () => {
    expect(shadows).toMatch(/--shadow-slots-xsmall:\s*0 0\.5px 1px #00000014;/)
  })
})

describe('LinearScale', () => {
  it('is a radio group of 1 to 10, 4px apart, as in Figma’s Form blocks', () => {
    render(<LinearScale aria-label="How likely?" />)
    const group = screen.getByRole('radiogroup', { name: 'How likely?' })
    expect(classes(group)).toContain(`gap-[${LINEAR_SCALE_ROW.gap}px]`)
    const radios = screen.getAllByRole('radio')
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(
      Array.from({ length: 10 }, (_, i) => String(LINEAR_SCALE_ROW.min + i)),
    )
    // One name, so the arrow keys move between them and a form gets one answer.
    expect(new Set(radios.map((radio) => radio.getAttribute('name'))).size).toBe(1)
  })

  it('takes another range', () => {
    render(<LinearScale aria-label="Rate" min={0} max={5} />)
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([
      '0',
      '1',
      '2',
      '3',
      '4',
      '5',
    ])
  })

  it('keeps its own answer: a click chooses it and shows Active/Pressed', () => {
    const onChange = vi.fn()
    render(<LinearScale aria-label="Rate" defaultValue={3} onChange={onChange} />)
    expect(screen.getByRole('radio', { name: '3' })).toHaveProperty('checked', true)
    fireEvent.click(screen.getByRole('radio', { name: '7' }))
    expect(onChange).toHaveBeenCalledWith(7)
    expect(screen.getByRole('radio', { name: '7' })).toHaveProperty('checked', true)
    expect(screen.getByRole('radio', { name: '7' }).closest('label')!.dataset.state).toBe('active')
    expect(screen.getByRole('radio', { name: '3' }).closest('label')!.dataset.state).toBe('rest')
  })

  it('follows a controlled value', () => {
    function Controlled() {
      const [value, setValue] = useState<number | null>(null)
      return (
        <>
          <LinearScale aria-label="Rate" value={value} onChange={setValue} />
          <output>{value ?? 'none'}</output>
        </>
      )
    }
    render(<Controlled />)
    expect(
      screen.getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked),
    ).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: '5' }))
    expect(screen.getByText('5', { selector: 'output' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: '5' })).toHaveProperty('checked', true)
  })

  it('disabled: every item is Disabled and can’t be chosen', () => {
    render(<LinearScale aria-label="Rate" disabled />)
    expect(screen.getByRole('radiogroup').getAttribute('aria-disabled')).toBe('true')
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveProperty('disabled', true)
      expect(radio.closest('label')!.dataset.state).toBe('disabled')
    }
  })

  it('passes live to the chosen answer', () => {
    render(<LinearScale aria-label="Rate" defaultValue={2} live />)
    expect(classes(screen.getByRole('radio', { name: '2' }).closest('label')!)).toEqual(
      expect.arrayContaining(look('active', LINEAR_SELECTION_BOX.liveStroke)),
    )
  })
})
