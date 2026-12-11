// Notification, Divider and Contact Us against Figma (notification.figma.ts).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ContactUsButton } from '../notification/contact-us'
import { Divider, type DividerWidth } from '../notification/divider'
import { Notification } from '../notification/notification'
import {
  CONTACT_US,
  DIVIDER,
  NOTIFICATION_DOT,
  NOTIFICATION_FILL,
  type NotificationFigmaColour,
  type NotificationFigmaSize,
} from '../notification/notification.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

function expectToken(token: string) {
  expect(tokens).toContain(`--${token}:`)
  expect(globals).toContain(`--color-${token}:`)
}

const STROKE = 'shadow-[inset_0_0_0_0.5px_var(--color-border-notification)]'

describe('🔔 Notification matches Figma (703:47157)', () => {
  for (const size of Object.keys(NOTIFICATION_DOT) as NotificationFigmaSize[]) {
    for (const color of Object.keys(NOTIFICATION_FILL) as NotificationFigmaColour[]) {
      for (const padded of [false, true]) {
        it(`${size}, ${color}${padded ? ', padded' : ''}: ${NOTIFICATION_DOT[size]}px, ${NOTIFICATION_FILL[color]}, 0.5px stroke`, () => {
          const { container } = render(<Notification size={size} color={color} padded={padded} />)
          const outer = container.firstElementChild!
          const dot = outer.firstElementChild!
          expect(outer).toHaveAttribute('aria-hidden', 'true')
          if (padded) expect(classes(outer)).toContain('p-[2px]')
          else expect(classes(outer).some((x) => x.startsWith('p-'))).toBe(false)
          expect(classes(dot)).toEqual(
            expect.arrayContaining([
              `size-[${NOTIFICATION_DOT[size]}px]`,
              'rounded-sm-7',
              `bg-${NOTIFICATION_FILL[color]}`,
              STROKE,
            ]),
          )
          expectToken(NOTIFICATION_FILL[color])
        })
      }
    }
  }

  it('with text: an 11px pill, 3px each side, the number Inter label Medium trimmed to cap height in white', () => {
    render(<Notification withText size="xlarge" count={12} />)
    const number = screen.getByText('12')
    const pill = number.parentElement!
    expect(classes(pill)).toEqual(
      expect.arrayContaining([
        'h-[11px]',
        'px-[3px]',
        'rounded-sm-7',
        'bg-bg-notification',
        STROKE,
      ]),
    )
    expect(classes(number)).toEqual(
      expect.arrayContaining(['text-label', 'font-medium', 'text-trim-cap', 'text-text-inverted']),
    )
    expect(classes(number).some((x) => x === 'font-mono')).toBe(false)
  })

  it('plain text: Fira Code Medium 11, text/secondary, no fill or stroke', () => {
    render(<Notification withText plainText size="xlarge" count={12} />)
    const number = screen.getByText('12')
    const wrap = number.parentElement!
    expect(classes(wrap)).toEqual(
      expect.arrayContaining(['font-mono', 'text-caption-m', 'font-medium', 'text-text-secondary']),
    )
    expect(classes(number)).toContain('text-trim-cap')
    expect(classes(wrap).some((x) => x.startsWith('bg-') || x.startsWith('shadow'))).toBe(false)
  })

  it('caps the count', () => {
    render(<Notification withText size="xlarge" count={150} />)
    expect(screen.getByText('99+')).toBeInTheDocument()
  })

  it('not in Figma: no pill for a count of 0 unless showZero; plain text still shows 0', () => {
    const { container: pill } = render(<Notification withText size="xlarge" count={0} />)
    expect(pill.innerHTML).toBe('')
    render(<Notification withText size="xlarge" count={0} showZero data-testid="zero" />)
    expect(screen.getByTestId('zero').textContent).toBe('0')
    render(<Notification withText plainText size="xlarge" count={0} data-testid="plain" />)
    expect(screen.getByTestId('plain').textContent).toBe('0')
    // The bare dot doesn't take a count, so it always shows.
    const { container: dot } = render(<Notification size="large" count={0} />)
    expect(dot.firstElementChild).not.toBeNull()
  })
})

const WIDTHS: Record<DividerWidth, 1.5 | 1 | 0.5> = { medium: 1.5, thin: 1, hairline: 0.5 }

describe('Divider matches Figma (3962:62431)', () => {
  for (const width of Object.keys(WIDTHS) as DividerWidth[]) {
    const px = WIDTHS[width]
    for (const padded of [false, true]) {
      for (const dashed of [false, true]) {
        for (const double of width === 'medium' ? [false, true] : [false]) {
          const box = (double ? 2 : padded || px === 0.5 ? 0 : px) + (padded ? 4 : 0)
          it(`${px}px${double ? ' double' : ''}${dashed ? ' dashed' : ''}${padded ? ' padded' : ''}: ${box}px box, ${DIVIDER.colour[px]}`, () => {
            const { container } = render(
              <Divider width={width} padded={padded} dashed={dashed} double={double} />,
            )
            const root = container.firstElementChild!
            const svg = root.querySelector('svg')!
            const lines = Array.from(svg.querySelectorAll('line'))
            expect(lines).toHaveLength(double ? 2 : 1)
            expect(classes(svg)).toContain(`stroke-${DIVIDER.colour[px]}`)
            expectToken(DIVIDER.colour[px])
            if (padded) expect(classes(root)).toContain('py-[2px]')
            else expect(classes(root).some((x) => /^p[xy]?-/.test(x))).toBe(false)
            // Layout height: the SVG's height less the half line it overhangs each side.
            const height = parseFloat(svg.style.height) + 2 * parseFloat(svg.style.marginBlock)
            expect(height + (padded ? 4 : 0)).toBeCloseTo(box)
            // Line centres measured from the top of Figma's box.
            const centres = lines.map((l) => Number(l.getAttribute('y1')) - px / 2)
            const first = double || padded || px === 0.5 ? 0 : px / 2
            expect(centres).toEqual(double ? [first, first + 2] : [first])
            for (const line of lines) {
              expect(line.getAttribute('stroke-width')).toBe(String(px))
              if (dashed) expect(line.getAttribute('stroke-dasharray')).toBe('2 2')
              else expect(line).not.toHaveAttribute('stroke-dasharray')
            }
          })
        }
      }
    }
  }

  it('double is only drawn at 1.5px, as in Figma', () => {
    const { container } = render(<Divider width="thin" double />)
    expect(container.querySelectorAll('line')).toHaveLength(1)
  })
})

describe('Contact Us matches Figma (3573:170618)', () => {
  it('48px circle in bg/light, 12px padding, shadow small, tertiary icon that turns secondary on hover', () => {
    render(<ContactUsButton />)
    const button = screen.getByRole('button', { name: 'Contact support' })
    expect(classes(button)).toEqual(
      expect.arrayContaining([
        'size-[48px]',
        'p-[12px]',
        'rounded-full',
        `bg-${CONTACT_US.fill}`,
        CONTACT_US.shadow,
        `text-${CONTACT_US.icon.rest}`,
        `hover:text-${CONTACT_US.icon.hover}`,
      ]),
    )
    expect(classes(button)).not.toContain('bg-white')
    expectToken(CONTACT_US.fill)
  })

  it('hover in 100ms ease in, out 50ms ease out', () => {
    render(<ContactUsButton />)
    expect(classes(screen.getByRole('button'))).toEqual(
      expect.arrayContaining([
        'transition-colors',
        'duration-[50ms]',
        'ease-figma-out',
        'hover:duration-100',
        'hover:ease-figma-in',
      ]),
    )
  })
})
