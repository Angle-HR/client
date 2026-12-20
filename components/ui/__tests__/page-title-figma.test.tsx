// Page-titles against Figma (page-title.figma.ts, 1666:28879).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PageTitle } from '../page-title'
import {
  PAGE_TITLE_BOX,
  PAGE_TITLE_COLOURS,
  PAGE_TITLE_STATES,
  type PageTitleState,
} from '../page-title/page-title.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const primitives = readFileSync(join(process.cwd(), 'styles/design-system/primitives.css'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

const states = Object.keys(PAGE_TITLE_STATES) as PageTitleState[]

describe('Page-titles matches Figma (1666:28879)', () => {
  it.each(states)('%s: its fill and text size, with the shared box and type', (state) => {
    const { fill, fontSize } = PAGE_TITLE_STATES[state]
    render(<PageTitle state={state}>Text</PageTitle>)
    const title = screen.getByRole('heading', { name: 'Text' })
    expect(title.tagName).toBe('H2')
    expect(classes(title)).toEqual(
      expect.arrayContaining([
        `bg-${fill}`,
        `text-[${fontSize}px]`,
        `p-[${PAGE_TITLE_BOX.padding}px]`,
        'font-semibold',
        'font-sans',
        // Figma's auto line height is the font's own: CSS normal.
        'leading-[normal]',
        // ls-44px- is -0.44px: tracking-tight.
        'tracking-tight',
        `text-${PAGE_TITLE_BOX.text.token}`,
        'w-fit',
        // Not in Figma: wraps (long words break) rather than leaving its container.
        'max-w-full',
        '[overflow-wrap:anywhere]',
      ]),
    )
    // Square corners, no stroke, shadow or trim.
    expect(classes(title).some((c) => /^(rounded|border|shadow|text-trim)/.test(c))).toBe(false)
  })

  it('defaults to Main, and can render another element', () => {
    render(<PageTitle as="h1">Main</PageTitle>)
    const title = screen.getByRole('heading', { level: 1 })
    expect(title.getAttribute('data-state')).toBe('main')
  })

  it("every colour exists with Figma's value, and tracking-tight is -0.44px", () => {
    for (const [token, value] of Object.entries(PAGE_TITLE_COLOURS)) {
      expect(primitives).toContain(`--color-${token}: ${value}`)
      expect(globals).toContain(`--color-${token}:`)
    }
    // -0.0275rem at a 16px root.
    expect(globals).toContain('--tracking-tight: -0.0275rem')
    expect(-0.0275 * 16).toBeCloseTo(PAGE_TITLE_BOX.text.tracking, 5)
  })
})
