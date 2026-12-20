import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SectionRule } from '../create/job-details-form'

const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)

describe('Job details rules match Figma (8973:613907)', () => {
  it('a padded Divider, 4px tall, with a 0.5px line in border/notification (black 6%)', () => {
    const { container } = render(<SectionRule />)
    const box = container.firstElementChild!
    const line = box.querySelector('line')!
    expect(classes(box)).toEqual(
      expect.arrayContaining(['py-[2px]', '[&>svg]:stroke-border-notification']),
    )
    expect(line).toHaveAttribute('stroke-width', '0.5')
    expect(line).not.toHaveAttribute('stroke-dasharray')
  })

  it('the rule inside Location & workspace is dashed, 2px on, 2px off', () => {
    const { container } = render(<SectionRule dashed />)
    expect(container.querySelector('line')).toHaveAttribute('stroke-dasharray', '2 2')
  })
})
