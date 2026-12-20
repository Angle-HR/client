// Tool tip against Figma (tooltip.figma.ts, 9233:462982): the outline of all
// 8 variants, the box, the text and the shape's fill, stroke and shadow.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Tooltip, tooltipOutline } from '../tooltip'
import {
  TOOLTIP_COLOURS,
  TOOLTIP_FIGMA_OUTLINES,
  TOOLTIP_SHAPE,
  TOOLTIP_SIZES,
  type TooltipDirection,
  type TooltipSize,
} from '../tooltip/tooltip.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

function expectToken(token: string) {
  expect(tokens).toContain(`--${token}:`)
  expect(globals).toContain(`--color-${token}:`)
}

type Point = [number, number]

/** Points along an M/L/C/Z path, close enough together to compare shapes. */
function sample(d: string): Point[] {
  const parts = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []
  const points: Point[] = []
  let at: Point = [0, 0]
  let start: Point = [0, 0]
  let i = 0
  const read = (): Point => [Number(parts[i++]), Number(parts[i++])]
  const line = (to: Point) => {
    for (let t = 1; t <= 8; t++)
      points.push([at[0] + ((to[0] - at[0]) * t) / 8, at[1] + ((to[1] - at[1]) * t) / 8])
    at = to
  }
  let command = ''
  while (i < parts.length) {
    if (/^[MLCZ]$/i.test(parts[i]!)) command = parts[i++]!.toUpperCase()
    if (command === 'M') {
      at = start = read()
      points.push(at)
      command = 'L'
    } else if (command === 'L') line(read())
    else if (command === 'C') {
      const [a, b, c] = [read(), read(), read()]
      for (let t = 1; t <= 24; t++) {
        const s = t / 24
        const u = 1 - s
        const w = [u * u * u, 3 * u * u * s, 3 * u * s * s, s * s * s] as const
        points.push([
          w[0] * at[0] + w[1] * a[0] + w[2] * b[0] + w[3] * c[0],
          w[0] * at[1] + w[1] * a[1] + w[2] * b[1] + w[3] * c[1],
        ])
      }
      at = c
    } else if (command === 'Z') {
      line(start)
      command = ''
    }
  }
  return points
}

/** How far a point is from a sampled path. */
function fromPath(p: Point, path: Point[]) {
  return Math.min(...path.slice(1).map((r, k) => toSegment(p, path[k]!, r)))
}

function toSegment(p: Point, q: Point, r: Point) {
  const [dx, dy] = [r[0] - q[0], r[1] - q[1]]
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / (dx * dx + dy * dy || 1)),
  )
  return Math.hypot(p[0] - q[0] - t * dx, p[1] - q[1] - t * dy)
}

/** How far apart two outlines are at their worst point. */
function distance(a: Point[], b: Point[]) {
  const oneWay = (from: Point[], to: Point[]) => Math.max(...from.map((p) => fromPath(p, to)))
  return Math.max(oneWay(a, b), oneWay(b, a))
}

const bounds = (points: Point[]) => ({
  left: Math.min(...points.map((p) => p[0])),
  top: Math.min(...points.map((p) => p[1])),
  right: Math.max(...points.map((p) => p[0])),
  bottom: Math.max(...points.map((p) => p[1])),
})

const A = TOOLTIP_SHAPE.arrowDepth
const variants = Object.keys(TOOLTIP_FIGMA_OUTLINES) as (keyof typeof TOOLTIP_FIGMA_OUTLINES)[]
const split = (key: string) => key.split('-') as [TooltipSize, TooltipDirection]

function measureAs(width: number, height: number) {
  return vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue({ width, height, top: 0, left: 0, right: width, bottom: height } as DOMRect)
}

afterEach(() => vi.restoreAllMocks())

describe('Tool tip outline matches Figma (9233:462982)', () => {
  it.each(variants)("%s: the same shape as Figma's Union, to within 0.03px", (key) => {
    const [size, direction] = split(key)
    const { box, d } = TOOLTIP_FIGMA_OUTLINES[key]
    const outline = tooltipOutline(size, direction, box[0], box[1])
    expect(distance(sample(outline.d), sample(d))).toBeLessThan(0.03)
    // The SVG is the Union's frame: the box plus the arrow on its side.
    const figma = bounds(sample(d))
    expect(outline.width).toBeCloseTo(figma.right, 3)
    expect(outline.height).toBeCloseTo(figma.bottom, 3)
    expect(figma.left).toBeCloseTo(0, 3)
    expect(figma.top).toBeCloseTo(0, 3)
  })

  it.each(variants)(
    '%s: stretches with the box, the arrow staying in the middle of its edge',
    (key) => {
      const [size, direction] = split(key)
      const [width, height] = size === 'small' ? [180, 22] : [220, 64]
      const outline = tooltipOutline(size, direction, width, height)
      const points = sample(outline.d)
      const across = direction === 'left' || direction === 'right'
      expect(bounds(points)).toEqual({
        left: expect.closeTo(0, 3),
        top: expect.closeTo(0, 3),
        right: expect.closeTo(across ? width + A : width, 3),
        bottom: expect.closeTo(across ? height : height + A, 3),
      })
      const tip: Record<TooltipDirection, Point> = {
        left: [0, height / 2],
        right: [width + A, height / 2],
        top: [width / 2, 0],
        down: [width / 2, height + A],
      }
      expect(fromPath(tip[direction], points)).toBeLessThan(0.001)
      // The SVG sits over the box, reaching out on the arrow's side.
      expect(outline.left).toBe(direction === 'left' ? -A : 0)
      expect(outline.top).toBe(direction === 'top' ? -A : 0)
    },
  )

  it("Large, Left with a taller box keeps Figma's arrow and 12px corners", () => {
    const tall = sample(tooltipOutline('large', 'left', 72, 80).d)
    const figma = sample(TOOLTIP_FIGMA_OUTLINES['large-left'].d)
    // The arrow end, moved down by half the extra height, is Figma's.
    const arrow = (points: Point[], middle: number) =>
      points.filter(([x, y]) => x < A + 0.01 && Math.abs(y - middle) < 6)
    const shifted = arrow(figma, 24).map(([x, y]) => [x, y + 16] as Point)
    expect(distance(arrow(tall, 40), shifted)).toBeLessThan(0.03)
  })
})

describe('Tool tip matches Figma', () => {
  it(`Small: a row, padding ${TOOLTIP_SIZES.small.paddingY}/${TOOLTIP_SIZES.small.paddingX}, at least ${TOOLTIP_SIZES.small.minHeight}px tall, one line of Body/S Medium`, () => {
    const { small } = TOOLTIP_SIZES
    render(<Tooltip>Inbox</Tooltip>)
    const tip = screen.getByRole('tooltip')
    expect(tip.dataset).toMatchObject({ size: 'small', direction: 'down' })
    expect(classes(tip)).toEqual(
      expect.arrayContaining([
        'relative',
        'inline-flex',
        'items-center',
        `min-h-[${small.minHeight}px]`,
        `px-[${small.paddingX}px]`,
        `py-[${small.paddingY}px]`,
        'whitespace-nowrap',
      ]),
    )
    expect(classes(screen.getByText('Inbox'))).toEqual(
      expect.arrayContaining([
        'relative',
        'text-trim-cap',
        'text-body-s',
        'leading-19_5',
        'font-medium',
        `text-${small.label.token}`,
      ]),
    )
    expect(globals).toMatch(/--text-body-s: var\(--text-size-13\)/)
  })

  it(`Large: a column, padding ${TOOLTIP_SIZES.large.padding}, ${TOOLTIP_SIZES.large.gap}px apart; the title wraps to the sub-text's width`, () => {
    const { large } = TOOLTIP_SIZES
    render(
      <Tooltip size="large" direction="top" subText="Sub-text">
        Title
      </Tooltip>,
    )
    const tip = screen.getByRole('tooltip')
    expect(classes(tip)).toEqual(
      expect.arrayContaining([
        'flex-col',
        'items-start',
        `p-[${large.padding}px]`,
        `gap-[${large.gap}px]`,
      ]),
    )
    expect(classes(tip).some((c) => /^(min-h|whitespace)/.test(c))).toBe(false)
    expect(classes(screen.getByText('Title'))).toEqual(
      expect.arrayContaining([
        'text-trim-cap-lines',
        'text-body-xs',
        'leading-19_2',
        'font-medium',
        `text-${large.title.token}`,
        'self-stretch',
        '[contain:inline-size]',
      ]),
    )
    expect(classes(screen.getByText('Sub-text'))).toEqual(
      expect.arrayContaining([
        // Not in Figma: wraps when the tooltip has no room for it on one line.
        'text-trim-cap-lines',
        '[overflow-wrap:anywhere]',
        'text-body-xs',
        'leading-19_2',
        'font-regular',
        `text-${large.subText.token}`,
      ]),
    )
    expect(globals).toMatch(/--text-body-xs: var\(--text-size-12\)/)
  })

  it('Large without a sub-text: the title stays on one line', () => {
    render(<Tooltip size="large">Title</Tooltip>)
    const title = screen.getByText('Title')
    expect(classes(title)).toContain('whitespace-nowrap')
    expect(classes(title)).not.toContain('[contain:inline-size]')
  })

  it.each(variants)(
    '%s: draws the measured box as one shape, bg/black with a 0.5px inside stroke and general shadow/small',
    (key) => {
      const [size, direction] = split(key)
      const [width, height] = TOOLTIP_FIGMA_OUTLINES[key].box
      measureAs(width, height)
      render(
        <Tooltip size={size} direction={direction}>
          Label
        </Tooltip>,
      )
      const tip = screen.getByRole('tooltip')
      // The box draws nothing itself once measured: the shape does.
      expect(classes(tip).some((c) => /^(bg-|rounded|shadow|border)/.test(c))).toBe(false)

      const outline = tooltipOutline(size, direction, width, height)
      const svg = tip.querySelector('svg')!
      expect(svg.getAttribute('aria-hidden')).toBe('true')
      expect(svg.getAttribute('width')).toBe(`${outline.width}`)
      expect(svg.getAttribute('height')).toBe(`${outline.height}`)
      expect(svg.style.left).toBe(`${outline.left}px`)
      expect(svg.style.top).toBe(`${outline.top}px`)
      expect(classes(svg)).toEqual(
        expect.arrayContaining([
          'absolute',
          'pointer-events-none',
          'overflow-visible',
          `[filter:${TOOLTIP_SHAPE.shadow.map((s) => `drop-shadow(${s})`).join('_')}]`,
        ]),
      )
      const clip = svg.querySelector('clipPath')!
      expect(clip.querySelector('path')!.getAttribute('d')).toBe(outline.d)
      const [fill, stroke] = svg.querySelectorAll(':scope > path')
      expect(fill!.getAttribute('d')).toBe(outline.d)
      expect(classes(fill!)).toEqual([`fill-${TOOLTIP_SHAPE.fill}`])
      // Figma's 0.5px inside stroke: 1px on the path, clipped to the inside.
      expect(stroke!.getAttribute('d')).toBe(outline.d)
      expect(stroke!.getAttribute('clip-path')).toBe(`url(#${clip.id})`)
      expect(stroke!.getAttribute('stroke-width')).toBe(`${TOOLTIP_SHAPE.stroke.weight * 2}`)
      expect(stroke!.getAttribute('stroke-linejoin')).toBe(TOOLTIP_SHAPE.stroke.join)
      expect(classes(stroke!)).toEqual(['fill-none', `stroke-${TOOLTIP_SHAPE.stroke.token}`])
    },
  )

  it("before it's measured (the server render), it's Figma's box with no arrow", () => {
    const html = renderToString(<Tooltip size="large">Title</Tooltip>)
    expect(html).not.toContain('<svg')
    expect(html).toContain('rounded-lg-12')
    expect(html).toContain('bg-bg-black')
    expect(html).toContain(
      `shadow-[inset_0_0_0_${TOOLTIP_SHAPE.stroke.weight}px_var(--color-${TOOLTIP_SHAPE.stroke.token}),${TOOLTIP_SHAPE.shadow.join(',')}]`,
    )
    expect(renderToString(<Tooltip>Label</Tooltip>)).toContain('rounded-sm-6')
  })

  it('every token exists, with Figma’s values', () => {
    for (const token of Object.keys(TOOLTIP_COLOURS)) expectToken(token)
    const decls = [...tokens.matchAll(/--bg-black: var\(--color-([\w-]+)\)/g)].map((m) => m[1])
    expect(decls).toEqual(['dark-grey-1', 'dark-grey-3', 'dark-grey-3'])
  })

  it('can be hidden from assistive tech when the control already says the same', () => {
    render(<Tooltip aria-hidden>Close</Tooltip>)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
