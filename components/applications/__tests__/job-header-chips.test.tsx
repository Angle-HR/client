import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { JobHeader } from '../candidates-header'

// Figma 12542:399417: Created by and Team use the default grey chip; only the
// date uses the transparent one.
function renderHeader(): void {
  render(
    <JobHeader
      title="Senior Product Designer"
      details={['JOB-0001', 'Design']}
      creator={{ name: 'Jerry Demo', colour: 'orange' }}
      reviewers={[{ name: 'Alice Morgan', colour: 'blue' }]}
      publishedOn="2026-11-21"
    />,
  )
}

const chipOf = (text: string): string[] =>
  (screen.getByText(text).closest('[class*="rounded-sm-7"]') as HTMLElement).className.split(/\s+/)

describe('Job header chips match Figma', () => {
  it('gives Created by the default grey chip, with its own hover', () => {
    renderHeader()
    const classes = chipOf('Jerry Demo')
    expect(classes).toEqual(
      expect.arrayContaining(['bg-bg-transparent-light', 'hover:bg-bg-transparent-medium']),
    )
    expect(classes).not.toContain('bg-transparent')
  })

  it('matches the Team chip', () => {
    renderHeader()
    const fill = (classes: string[]): string[] => classes.filter((c) => c.includes('bg-'))
    expect(fill(chipOf('Jerry Demo'))).toEqual(fill(chipOf('Alice Morgan')))
  })

  it('keeps the date on the transparent chip', () => {
    renderHeader()
    expect(chipOf('21 Nov 2026')).toContain('bg-transparent')
  })
})

describe('Long text in the header wraps instead of being cut off', () => {
  it('breaks the details line between details, never inside one', () => {
    render(
      <JobHeader
        title="Senior Product Designer"
        details={['JOB-0001', 'Design', 'Hybrid', 'Anywhere in the United Kingdom']}
        creator={null}
        reviewers={[]}
        publishedOn=""
      />,
    )
    const line = screen.getByText(/JOB-0001/).closest('p') as HTMLElement
    expect(line).toHaveTextContent('JOB-0001 ⋅ Design ⋅ Hybrid ⋅ Anywhere in the United Kingdom')
    expect(line.className).not.toContain('whitespace-nowrap')
    expect(line.className).toContain('text-trim-cap-lines')
    const parts = [...line.querySelectorAll('span')]
    expect(parts.map((part) => part.textContent)).toEqual([
      'JOB-0001 ⋅',
      'Design ⋅',
      'Hybrid ⋅',
      'Anywhere in the United Kingdom',
    ])
    for (const part of parts) expect(part.className).toContain('whitespace-nowrap')
  })
})

// Not in Figma: a long name ends in "…" inside its own chip, never past the row.
describe('A person chip too long for the row', () => {
  const classesOf = (element: Element | null): string[] =>
    (element?.className ?? '').toString().split(/\s+/)

  function renderLong(picker: boolean): void {
    render(
      <JobHeader
        title="Senior Product Designer"
        details={[]}
        creator={{ name: 'Maximiliana Featherstonehaugh-Worthington', colour: 'orange' }}
        reviewers={[
          { name: 'Alice Morgan', colour: 'blue' },
          { name: 'Bob Okafor', colour: 'green' },
        ]}
        publishedOn=""
        reviewerPicker={
          picker ? { people: [], selectedIds: [], onChange: () => undefined } : undefined
        }
      />,
    )
  }

  it.each([false, true])(
    'gives the Team chip what the row has left after its label (picker: %s)',
    (picker) => {
      renderLong(picker)
      const chip = screen.getByText('Alice Morgan and Bob Okafor').closest('.group\\/chip')!
      // The chip may be no wider than its container (max-w-full), so its
      // container is a box of its own that shrinks, beside the label…
      expect(classesOf(chip)).toEqual(expect.arrayContaining(['max-w-full', 'min-w-0']))
      const box = chip.parentElement!
      expect(classesOf(box)).toEqual(expect.arrayContaining(['flex', 'min-w-0']))
      expect(box.previousElementSibling).toHaveTextContent('Team:')
      // …in a row that may shrink too.
      expect(classesOf(box.parentElement)).toContain('min-w-0')
    },
  )

  it('lets Created by shrink the same way', () => {
    renderLong(false)
    const chip = screen
      .getByText('Maximiliana Featherstonehaugh-Worthington')
      .closest('.group\\/chip')!
    expect(classesOf(chip.parentElement)).toContain('min-w-0')
    expect(chip.parentElement!.previousElementSibling).toHaveTextContent('Created by:')
    expect(classesOf(chip.parentElement!.parentElement)).toContain('min-w-0')
  })
})
