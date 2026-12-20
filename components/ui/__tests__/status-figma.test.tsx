import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Status } from '../status'
import {
  STATUS_COLOURS,
  STATUS_KINDS,
  STATUS_SIZES,
  STATUS_SUBTEXT,
  type StatusKind,
  type StatusSize,
} from '../status/status.figma'

const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const primitives = readFileSync(join(process.cwd(), 'styles/design-system/primitives.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
const maskOf = (el: Element) => (el as HTMLElement).style.maskImage.replace(/"/g, '')

const KINDS = Object.keys(STATUS_KINDS) as StatusKind[]
const SIZES = Object.keys(STATUS_SIZES) as StatusSize[]

/** Parts of a rendered Status: the row, its icon and title, and the list. */
function parts(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement
  const row = (root.querySelector('[data-part="row"]') as HTMLElement | null) ?? root
  const [icon, title] = Array.from(row.children) as [HTMLElement, HTMLElement]
  return { root, row, icon, title, list: root.querySelector('ul') }
}

/** A token's hex in light or dark, through tokens.css to primitives.css. */
function resolve(token: string, mode: 'light' | 'dark'): string {
  const light = tokens.slice(0, tokens.indexOf('@media (prefers-color-scheme: dark)'))
  const dark = tokens.slice(tokens.indexOf(':root[data-theme="dark"]'))
  const block = mode === 'light' ? light : dark
  const primitive = block.match(new RegExp(`--${token}: var\\(--(color-[\\w-]+)\\);`))?.[1]
  if (!primitive) throw new Error(`--${token} not found in ${mode}`)
  const value = primitives.match(new RegExp(`--${primitive}: (#[0-9a-f]{6});`))?.[1]
  if (!value) throw new Error(`--${primitive} has no hex`)
  return value
}

describe('Status: every Figma variant', () => {
  for (const size of SIZES) {
    for (const kind of KINDS) {
      it(`${STATUS_KINDS[kind].figma}, ${size}, no subtext`, () => {
        const { container } = render(
          <Status status={kind} size={size}>
            Status
          </Status>,
        )
        const { root, icon, title, list } = parts(container)
        const spec = STATUS_SIZES[size]
        const c = classes(root)
        expect(c).toContain('inline-flex')
        // Top-aligned with the title half the spare height down: one line centres
        // on the icon as in Figma, and a long title wraps below (not in Figma).
        expect(c).toContain('items-start')
        expect(c).toContain('w-fit')
        expect(c).toContain('max-w-full')
        expect(c).toContain(`min-h-[${spec.height}px]`)
        if (spec.gap) expect(c).toContain(`gap-[${spec.gap}px]`)
        else expect(c.some((x) => x.startsWith('gap-'))).toBe(false)
        if (spec.paddingX) expect(c).toContain(`px-[${spec.paddingX}px]`)
        else expect(c.some((x) => /^p[xl]?-/.test(x))).toBe(false)
        // Icon: the size's box, Figma's glyph, the status colour.
        expect(icon.style.width).toBe(`${spec.icon}px`)
        expect(icon.style.height).toBe(`${spec.icon}px`)
        expect(maskOf(icon)).toBe(`url(/dashboard/icons/${STATUS_KINDS[kind].icon}.svg)`)
        expect(classes(icon)).toContain(`text-${STATUS_KINDS[kind].iconToken}`)
        expect(icon.getAttribute('aria-hidden')).toBe('true')
        // Title: the size's style, cap-trimmed, hugging, the status colour.
        const t = classes(title)
        expect(t).toContain(size === 'medium' ? 'text-body-xs' : 'text-caption-m')
        expect(t).toContain(`font-${spec.title.weight === 500 ? 'medium' : 'normal'}`)
        expect(t).toContain('text-trim-cap-lines')
        expect(t).toContain('[overflow-wrap:anywhere]')
        expect(t).toContain(`pt-[calc((${spec.height}px-0.727em)/2)]`)
        expect(t).toContain(`text-${STATUS_KINDS[kind].textToken}`)
        expect(title.textContent).toBe('Status')
        expect(list).toBeNull()
        expect(root.dataset.status).toBe(kind)
      })
    }
  }

  for (const kind of KINDS) {
    it(`${STATUS_KINDS[kind].figma}, medium, with subtext`, () => {
      const { container } = render(
        <Status status={kind} subtext={['sdsdsd']}>
          Status
        </Status>,
      )
      const { root, row, icon, title, list } = parts(container)
      const gap = STATUS_KINDS[kind].gapWithSubtext ?? STATUS_SIZES.medium.gapWithSubtext
      expect(classes(root)).toEqual(expect.arrayContaining(['flex', 'flex-col']))
      expect(classes(root)).toContain(`gap-[${STATUS_SUBTEXT.gap}px]`)
      expect(classes(row)).toEqual(expect.arrayContaining(['flex', 'items-start', 'min-h-[14px]']))
      expect(classes(row)).toContain(`gap-[${gap}px]`)
      expect(classes(icon)).toContain(`text-${STATUS_KINDS[kind].iconToken}`)
      expect(classes(title)).toContain(`text-${STATUS_KINDS[kind].textToken}`)
      expect(list).not.toBeNull()
      expect(list!.textContent).toBe('sdsdsd')
    })
  }

  it('Neutral keeps a 4px gap with the subtext, the others 3 (Figma oddity)', () => {
    expect(STATUS_KINDS.neutral.gapWithSubtext).toBe(4)
    expect(STATUS_SIZES.medium.gapWithSubtext).toBe(3)
    expect(KINDS.filter((k) => STATUS_KINDS[k].gapWithSubtext !== undefined)).toEqual(['neutral'])
  })

  it('only Success has its own icon; the rest use the warning triangle', () => {
    expect(KINDS.map((k) => STATUS_KINDS[k].icon)).toEqual([
      'check-badge-solid',
      'exclamation-triangle-solid',
      'exclamation-triangle-solid',
      'exclamation-triangle-solid',
      'exclamation-triangle-solid',
    ])
  })

  it('defaults to Figma’s: Success, Medium, no subtext', () => {
    const { container } = render(<Status>Status</Status>)
    const { root, icon } = parts(container)
    expect(root.dataset.status).toBe('success')
    expect(icon.style.width).toBe('14px')
    expect(root.querySelector('ul')).toBeNull()
  })
})

describe('Status subtext', () => {
  it('is a list in Body/xS Regular, text/Secondary, trimmed above the first line and below the last', () => {
    const { container } = render(
      <Status status="warning" subtext={['Salary range missing', 'Age requirement']}>
        Not Compliant
      </Status>,
    )
    const list = container.querySelector('ul')!
    expect(list.getAttribute('role')).toBe('list')
    const c = classes(list)
    expect(c).toEqual(
      expect.arrayContaining([
        'text-body-xs',
        'leading-19_2',
        'font-normal',
        'text-trim-cap-lines',
        `text-${STATUS_SUBTEXT.token}`,
      ]),
    )
    // No space between items (Figma's list spacing 0).
    expect(c.some((x) => /^(gap|space)-/.test(x))).toBe(false)
    const items = list.querySelectorAll('li')
    expect(items).toHaveLength(2)
    expect(items[1]!.textContent).toBe('Age requirement')
  })

  it('bullets: a 3.75px dot centred in the 18px indent, 1.33px above the baseline, wrapped lines at 18px', () => {
    const { container } = render(<Status subtext={['No issues found.']}>Compliant</Status>)
    const li = container.querySelector('li')!
    const c = classes(li)
    const { indent, bullet } = STATUS_SUBTEXT
    expect(c).toContain(`pl-[${indent}px]`)
    expect(c).toContain(`-indent-[${indent}px]`)
    expect(c).toContain(`before:size-[${bullet.size}px]`)
    expect(c).toContain(`before:ml-[${bullet.left}px]`)
    expect(c).toContain(`before:mr-[${+(indent - bullet.left - bullet.size).toFixed(2)}px]`)
    expect(c).toContain(`before:align-[${bullet.aboveBaseline}px]`)
    expect(c).toEqual(
      expect.arrayContaining([
        'before:inline-block',
        'before:rounded-full',
        'before:bg-current',
        "before:content-['']",
      ]),
    )
    // The dot is centred in the indent.
    expect(bullet.left + bullet.size / 2).toBeCloseTo(indent / 2, 1)
  })

  it('takes rich items (the Publish step’s “Fix this” links)', () => {
    const { container } = render(
      <Status
        status="warning"
        subtext={[
          <span key="a">
            Salary range missing <a href="/fix">Fix this</a>
          </span>,
        ]}
      >
        Not Compliant
      </Status>,
    )
    expect(container.querySelector('li a')?.getAttribute('href')).toBe('/fix')
  })

  it('Small has no subtext, as in Figma; an empty list shows none', () => {
    const small = render(
      <Status size="small" subtext={['x']}>
        Status
      </Status>,
    )
    expect(small.container.querySelector('ul')).toBeNull()
    const empty = render(<Status subtext={[]}>Status</Status>)
    expect(empty.container.querySelector('ul')).toBeNull()
  })
})

describe('Status: nothing Figma lacks', () => {
  it('has no hover, focus, motion, fill, border or shadow', () => {
    const { container } = render(
      <Status status="error" subtext={['x']}>
        Status
      </Status>,
    )
    for (const el of container.querySelectorAll('*')) {
      const c = classes(el).filter((x) => !x.startsWith('before:'))
      expect(c.filter((x) => /^(hover|focus|focus-visible|active):/.test(x))).toEqual([])
      expect(c.filter((x) => /^(transition|duration|ease|animate)/.test(x))).toEqual([])
      expect(c.filter((x) => /^(border|shadow|ring|outline|rounded)/.test(x))).toEqual([])
      expect(c.filter((x) => /^bg-/.test(x) && x !== 'bg-current')).toEqual([])
    }
  })

  it('swaps the icon, as Figma’s instances do', () => {
    const { container } = render(
      <Status status="neutral" size="small" icon="clock-solid">
        Sending
      </Status>,
    )
    expect(maskOf(parts(container).icon)).toBe('url(/dashboard/icons/clock-solid.svg)')
  })
})

describe('Status tokens', () => {
  for (const [token, [light, dark]] of Object.entries(STATUS_COLOURS)) {
    it(`${token}: ${light} light, ${dark} dark, with a --color-* utility`, () => {
      expect(globals).toContain(`--color-${token}:`)
      expect(resolve(token, 'light')).toBe(light)
      expect(resolve(token, 'dark')).toBe(dark)
    })
  }

  it('the system-dark block matches the dark block', () => {
    const media = tokens.slice(
      tokens.indexOf('@media (prefers-color-scheme: dark)'),
      tokens.indexOf(':root[data-theme="dark"]'),
    )
    for (const token of Object.keys(STATUS_COLOURS).filter((t) => t.includes('status'))) {
      const line = (block: string) => block.match(new RegExp(`--${token}: [^;]+;`))?.[0]
      expect(line(media)).toBe(line(tokens.slice(tokens.indexOf(':root[data-theme="dark"]'))))
    }
  })
})
