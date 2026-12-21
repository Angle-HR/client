import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Stepper } from '../stepper/stepper'
import { STEPPER_COLOURS, STEPPER_LAYOUT } from '../stepper/stepper.figma'

const steps = [
  { label: 'Jobs', href: '/jobs', completed: true },
  { label: 'Job details', href: '/details', completed: true },
  { label: 'Application form', completed: true, current: true },
  { label: 'Permissions', href: '/permissions' },
]

function trail() {
  render(<Stepper aria-label="Job creation steps" steps={steps} />)
  return screen.getByRole('navigation', { name: 'Job creation steps' })
}

describe('Stepper matches Figma StepperItem (5395:54764)', () => {
  it("lays the items out as the stepper-wrapper does: 8px each side, 10px before each item's text", () => {
    expect(STEPPER_LAYOUT).toMatchObject({
      wrapperPadding: 8,
      itemPaddingLeft: 10,
      chevronSlot: 21,
    })
    const nav = trail()
    expect(nav).toHaveClass('px-[8px]')
    for (const item of within(nav).getAllByRole('listitem')) {
      expect(item).toHaveClass('pl-[10px]', 'text-body-xs', 'leading-19_2')
    }
  })

  it('completed: primary text and a secondary "›"; not completed: both tertiary', () => {
    expect(STEPPER_COLOURS.completed).toEqual({ text: 'text/primary', chevron: 'text/Secondary' })
    const nav = trail()
    const [jobs, , , permissions] = within(nav).getAllByRole('listitem')
    expect(jobs).toHaveClass('text-text-primary')
    expect(jobs!.querySelector('[aria-hidden="true"]')).toHaveClass(
      'w-[21px]',
      'text-text-secondary',
    )
    expect(permissions).toHaveClass('text-text-tertiary')
  })

  it('puts a "›" after every item but the last, unless it ends with one', () => {
    const nav = trail()
    const items = within(nav).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('[aria-hidden="true"]') !== null)).toEqual([
      true,
      true,
      true,
      false,
    ])
  })

  it('a trail can end on "›" (show Chevron on the last item)', () => {
    render(<Stepper aria-label="Template steps" steps={steps.slice(0, 2)} endsWithChevron />)
    const items = within(screen.getByRole('navigation')).getAllByRole('listitem')
    expect(items[1]!.querySelector('[aria-hidden="true"]')).toHaveTextContent('›')
  })

  it('not in Figma: steps with somewhere to go are links with no underline; the open one is plain and marked', () => {
    const nav = trail()
    const link = within(nav).getByRole('link', { name: 'Job details' })
    expect(link).toHaveAttribute('href', '/details')
    expect(link.className).not.toMatch(/underline/)
    expect(link).toHaveClass('hover:text-text-primary')
    expect(within(nav).queryByRole('link', { name: 'Application form' })).toBeNull()
    expect(within(nav).getByText('Application form').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    )
  })

  it('a breadcrumb marks the page instead of the step', () => {
    render(
      <Stepper
        aria-label="Breadcrumb"
        currentAs="page"
        steps={[
          { label: 'Jobs', href: '/jobs', completed: true },
          { label: 'Senior Product Designer (48)', completed: true, current: true },
        ]}
      />,
    )
    expect(screen.getByText('Senior Product Designer (48)').closest('li')).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})
