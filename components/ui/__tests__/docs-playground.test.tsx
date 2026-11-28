import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { EntryPlayground } from '@/docs/components/playground'
import { ENTRIES } from '@/docs/playground/entries'

describe('docs playground', () => {
  for (const entry of ENTRIES)
    it(`${entry.name} renders with a control for every simple prop, and its code`, () => {
      const { container } = render(<EntryPlayground entry={entry} />)
      const preview = screen.getByRole('region', { name: `${entry.name} preview` })
      expect(preview).not.toHaveTextContent("doesn't render")
      expect(preview.innerHTML).not.toBe('')
      expect(container.querySelector('[data-playground-code]')).toHaveTextContent(
        `import { ${entry.name} } from '${entry.importFrom}'`,
      )
      // Every switch turns on and shows in the code.
      for (const name of Object.keys(entry.switches ?? {})) {
        fireEvent.click(screen.getByRole('switch', { name }))
        expect(container.querySelector('[data-playground-code]')!.textContent).toContain(
          entry.switches![name],
        )
      }
    })

  it('leaves defaults out of the code and adds what changed', () => {
    const button = ENTRIES.find((e) => e.name === 'Button')!
    const { container } = render(<EntryPlayground entry={button} />)
    expect(container.querySelector('[data-playground-code]')).toHaveTextContent(
      '<Button>Save changes</Button>',
    )
    fireEvent.click(screen.getByRole('switch', { name: 'loading' }))
    expect(container.querySelector('[data-playground-code]')).toHaveTextContent(
      '<Button loading>Save changes</Button>',
    )
  })
})
