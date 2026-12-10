import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { DateInput, EMPTY_DATE } from '../input/date-input'
import { LabelWrapper } from '../input/label-wrapper'
import { LABEL_FIGMA } from '../input/label-wrapper.figma'
import { TextInput } from '../input/text-input'
import { InputSelection } from '../input-selection/input-selection'

const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)

describe('LabelWrapper matches Figma (5117:122194)', () => {
  it(`default: ${LABEL_FIGMA.height}px line, inset ${LABEL_FIGMA.paddingLeft}px, ${LABEL_FIGMA.colour.default}`, () => {
    render(<LabelWrapper label="Name" />)
    const c = classes(screen.getByText('Name'))
    // In rem (9px at the normal 16px root) so the label grows with its text from 1600px wide.
    expect(c).toContain(`h-[${LABEL_FIGMA.height / 16}rem]`)
    expect(c).toContain(`pl-[${LABEL_FIGMA.paddingLeft}px]`)
    expect(c).toContain(LABEL_FIGMA.label.utility)
    expect(c).toContain(LABEL_FIGMA.label.weight)
    expect(c).toContain(`text-${LABEL_FIGMA.colour.default}`)
  })

  it(`required: a ${LABEL_FIGMA.required.size}px red "*" ${LABEL_FIGMA.gap}px after the label, no space`, () => {
    render(<LabelWrapper label="Name" required />)
    const label = screen.getByText('Name')
    expect(classes(label)).toContain(`gap-[${LABEL_FIGMA.gap}px]`)
    const star = label.querySelector('[aria-hidden="true"]')!
    expect(star.textContent).toBe(LABEL_FIGMA.required.text)
    expect(classes(star)).toContain(LABEL_FIGMA.required.utility)
    expect(classes(star)).toContain(`text-${LABEL_FIGMA.required.colour}`)
    expect(label.textContent).toBe('Name*')
  })

  it(`icon: ${LABEL_FIGMA.icon.size}px, ${LABEL_FIGMA.icon.colour}, after the label and before the asterisk; line ${LABEL_FIGMA.icon.lineHeight}px`, () => {
    render(<LabelWrapper label="Past (1)" required icon={<svg data-testid="chev" />} />)
    const label = screen.getByText('Past (1)')
    expect(classes(label)).toContain(`h-[${LABEL_FIGMA.icon.lineHeight / 16}rem]`)
    const box = screen.getByTestId('chev').parentElement!
    expect(box).toHaveAttribute('aria-hidden', 'true')
    expect(classes(box)).toEqual(
      expect.arrayContaining([
        `size-[${LABEL_FIGMA.icon.size}px]`,
        `text-${LABEL_FIGMA.icon.colour}`,
        'shrink-0',
      ]),
    )
    // Order: label text, icon, asterisk.
    const kids = [...label.childNodes]
    expect(kids[0]?.textContent).toBe('Past (1)')
    expect(kids[1]).toBe(box)
    expect((kids[2] as Element).textContent).toBe('*')
    expect(classes(label)).toContain(`gap-[${LABEL_FIGMA.gap}px]`)
  })

  it('icon: none by default, and none on Prod (Figma has it on the default label only)', () => {
    const { container, unmount } = render(<LabelWrapper label="Name" />)
    expect(container.querySelector('[data-label-icon]')).toBeNull()
    unmount()
    const prod = render(<LabelWrapper label="Question" prod icon={<svg />} />)
    expect(prod.container.querySelector('[data-label-icon]')).toBeNull()
    expect(classes(screen.getByText('Question'))).toContain(`h-[${LABEL_FIGMA.height / 16}rem]`)
  })

  it('the default icon file exists', async () => {
    const { existsSync } = await import('node:fs')
    expect(existsSync(`public${LABEL_FIGMA.icon.defaultSrc}`)).toBe(true)
  })

  it('not required: no asterisk', () => {
    render(<LabelWrapper label="Name" />)
    expect(screen.getByText('Name').querySelector('[aria-hidden="true"]')).toBeNull()
  })

  it(`prod: ${LABEL_FIGMA.colour.prod} title, subtext ${LABEL_FIGMA.subtext.gap}px below, padding ${LABEL_FIGMA.prodPaddingBottom.withSubtext}px`, () => {
    const { container } = render(<LabelWrapper label="Question" subtext="Pick one" prod />)
    expect(classes(screen.getByText('Question'))).toContain(`text-${LABEL_FIGMA.colour.prod}`)
    const root = classes(container.firstElementChild!)
    expect(root).toContain(`gap-${LABEL_FIGMA.subtext.gap}`)
    expect(root).toContain(`pb-${LABEL_FIGMA.prodPaddingBottom.withSubtext}`)
    expect(classes(screen.getByText('Pick one'))).toContain(`text-${LABEL_FIGMA.subtext.colour}`)
  })

  it(`prod without subtext: padding ${LABEL_FIGMA.prodPaddingBottom.without}px`, () => {
    const { container } = render(<LabelWrapper label="Question" prod />)
    expect(classes(container.firstElementChild!)).toContain(
      `pb-${LABEL_FIGMA.prodPaddingBottom.without}`,
    )
  })
})

describe('the inputs share the Figma label and its Required asterisk', () => {
  const cases = {
    TextInput: (required: boolean) => <TextInput label="Field" required={required} />,
    InputSelection: (required: boolean) => (
      <InputSelection label="Field" required={required} options={[{ value: 'a', label: 'A' }]} />
    ),
    DateInput: (required: boolean) => (
      <DateInput label="Field" required={required} value={EMPTY_DATE} onChange={() => {}} />
    ),
  }
  for (const [name, make] of Object.entries(cases)) {
    it(`${name}: asterisk only when required`, () => {
      const { unmount } = render(make(true))
      const star = screen.getByText('Field').querySelector('[aria-hidden="true"]')
      expect(star?.textContent).toBe('*')
      expect(classes(star!)).toContain(LABEL_FIGMA.required.utility)
      unmount()
      render(make(false))
      expect(screen.getByText('Field').querySelector('[aria-hidden="true"]')).toBeNull()
    })
  }

  it('required reaches the field for screen readers', () => {
    render(<TextInput label="Name" required />)
    expect(screen.getByLabelText(/^Name/).getAttribute('aria-required')).toBe('true')
    render(<DateInput label="When" required value={EMPTY_DATE} onChange={() => {}} />)
    expect(screen.getAllByLabelText('Day').at(-1)!.hasAttribute('required')).toBe(true)
  })
})
