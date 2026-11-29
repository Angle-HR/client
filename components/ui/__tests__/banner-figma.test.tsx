// Banners against Figma (banner.figma.ts): Banner/small, Banner/info,
// Banner/Large and the logo.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { BannerInfo } from '../banner/banner-info'
import { BannerLarge } from '../banner/banner-large'
import { BannerSmall, type BannerSmallState } from '../banner/banner-small'
import {
  BANNER_LARGE_FIGMA_NAMES,
  BANNER_LARGE_ICONS,
  BANNER_SMALL_FIGMA_NAMES,
  BANNER_SMALL_ICONS,
  BANNER_SMALL_STATES,
  BANNER_SMALL_UNDO,
  LOGO,
  type BannerLargeFigmaState,
} from '../banner/banner.figma'
import { Logo } from '../banner/logo'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
const mask = (el: Element) => el.getAttribute('style') ?? ''

/** The token exists, and Tailwind can use it as a colour. */
function expectToken(token: string) {
  expect(tokens).toContain(`--${token}:`)
  expect(globals).toContain(`--color-${token}:`)
}

const SMALL_STATES = Object.keys(BANNER_SMALL_STATES) as BannerSmallState[]

describe('Banner/small matches Figma (2785:34165)', () => {
  for (const state of SMALL_STATES) {
    for (const outline of [true, false]) {
      for (const withButton of [false, true]) {
        const look = BANNER_SMALL_STATES[state][outline ? 'outline' : 'noOutline']
        const icon = BANNER_SMALL_ICONS[state][!outline && withButton ? 'outline' : 'solid']
        it(`${BANNER_SMALL_FIGMA_NAMES[state]}, outline ${outline ? 'Yes' : 'No'}, button ${withButton ? 'Yes' : 'No'}: ${look.bg}, ${look.text}, ${icon} in ${look.icon}`, () => {
          render(
            <BannerSmall state={state} outline={outline} withButton={withButton}>
              Job reopened
            </BannerSmall>,
          )
          const root = screen.getByRole(state === 'error' ? 'alert' : 'status')
          const c = classes(root)
          expect(c).toEqual(
            expect.arrayContaining(['inline-flex', 'rounded-lg-10', 'pr-[3px]', `bg-${look.bg}`]),
          )
          if (withButton) expect(c).toContain('gap-[8px]')
          else expect(c.some((x) => x.startsWith('gap-'))).toBe(false)
          if (outline)
            expect(c).toEqual(
              expect.arrayContaining(['outline', '-outline-offset-1', `outline-${look.border}`]),
            )
          else expect(c.some((x) => x.startsWith('outline'))).toBe(false)

          const message = root.firstElementChild!
          expect(classes(message)).toEqual(
            expect.arrayContaining(['gap-[4px]', 'p-[8px]', `text-${look.text}`]),
          )
          const iconEl = message.firstElementChild!
          expect(mask(iconEl)).toContain(`/dashboard/icons/${icon}.svg`)
          expect(mask(iconEl)).toContain('width: 14px')
          expect(classes(iconEl)).toContain(`text-${look.icon}`)

          const text = screen.getByText('Job reopened')
          expect(classes(text)).toEqual(
            expect.arrayContaining(['text-trim-cap', 'truncate-cap', 'text-body-s', 'font-medium']),
          )

          const undo = screen.queryByRole('button', { name: 'Undo' })
          if (withButton)
            expect(classes(undo)).toContain(`text-text-btn-${BANNER_SMALL_UNDO[state]}-secondary`)
          else expect(undo).toBeNull()

          for (const token of [look.bg, look.border, look.text, look.icon]) expectToken(token)
        })
      }
    }
  }

  it('close is the light-w-hover Icon Button with the 12.16px x-circle (the file at 15.2px)', () => {
    render(<BannerSmall>Saved</BannerSmall>)
    const close = screen.getByRole('button', { name: 'Dismiss notification' })
    expect(classes(close)).toEqual(
      expect.arrayContaining(['text-text-tertiary', 'hover:bg-bg-transparent-light']),
    )
    const glyph = close.querySelector('[style*="x-circle-solid"]')!
    expect(mask(glyph)).toContain('width: 15.2px')
  })

  // Not in Figma yet: Figma has light-w-hover only on outlined Info with Undo.
  // Decided 28 Nov 2026 that every variant uses it.
  for (const state of SMALL_STATES) {
    for (const outline of [true, false]) {
      for (const withButton of [false, true]) {
        it(`${BANNER_SMALL_FIGMA_NAMES[state]}, outline ${outline ? 'Yes' : 'No'}, button ${withButton ? 'Yes' : 'No'}: close is light-w-hover`, () => {
          render(
            <BannerSmall state={state} outline={outline} withButton={withButton}>
              Saved
            </BannerSmall>,
          )
          const c = classes(screen.getByRole('button', { name: 'Dismiss notification' }))
          expect(c).toContain('hover:bg-bg-transparent-light')
          expect(c).not.toContain('hover:bg-transparent')
        })
      }
    }
  }

  it('no ring, shadow or opacity that Figma lacks', () => {
    render(<BannerSmall state="info">Saved</BannerSmall>)
    const c = classes(screen.getByRole('status'))
    expect(c.some((x) => /^(ring|shadow|opacity)/.test(x))).toBe(false)
  })
})

describe('Banner/info matches Figma (4333:38604)', () => {
  it('4px top and bottom, 10px sides with the 1px rule inside, 12px gap, cap-trimmed text', () => {
    render(<BannerInfo title="EU Pay Transparency Directive" body="Directive 2023/970 …" />)
    const note = screen.getByRole('note')
    expect(classes(note)).toEqual(
      expect.arrayContaining([
        'border-l',
        'border-border-banner-info',
        'py-[4px]',
        'pr-[10px]',
        'pl-[9px]',
        'gap-[12px]',
      ]),
    )
    expect(classes(screen.getByText('EU Pay Transparency Directive'))).toEqual(
      expect.arrayContaining([
        'text-trim-cap-lines',
        'text-body-s',
        'font-medium',
        'text-text-blue-accent',
      ]),
    )
    expect(classes(screen.getByText('Directive 2023/970 …'))).toEqual(
      expect.arrayContaining([
        'text-trim-cap-lines',
        'text-body-xs',
        'leading-19_2',
        'text-text-secondary',
      ]),
    )
    for (const token of ['border-banner-info', 'text-blue-accent', 'text-secondary'])
      expectToken(token)
  })
})

const LARGE_STATES = Object.keys(BANNER_LARGE_ICONS) as BannerLargeFigmaState[]
const noop = () => {}

describe('Banner/Large matches Figma (7923:246932)', () => {
  for (const state of LARGE_STATES) {
    const spec = BANNER_LARGE_ICONS[state]
    it(`${BANNER_LARGE_FIGMA_NAMES[state]}: ${spec.icon} in ${spec.colour}`, () => {
      const { container } = render(<BannerLarge state={state} title="Job assigned" />)
      const icon = container.querySelector('p')!.parentElement!.previousElementSibling!
      const colour = `text-${spec.colour}`
      expect(classes(icon)).toContain(colour)
      if (state === 'loading') {
        const svg = icon.querySelector('svg')!
        expect(svg.querySelectorAll('g[fill="currentColor"] path')).toHaveLength(7)
        expect(svg.querySelectorAll('g.fill-text-tertiary path')).toHaveLength(3)
      } else {
        expect(mask(icon.firstElementChild!)).toContain(`/dashboard/icons/${spec.icon}.svg`)
        expect(mask(icon.firstElementChild!)).toContain('width: 15px')
      }
    })
  }

  it('300px, bg/light, 10px corners, 8.5px in, the 0.5px stroke and shadow/medium', () => {
    render(<BannerLarge title="Job assigned" />)
    expect(classes(screen.getByRole('status'))).toEqual(
      expect.arrayContaining([
        'w-[300px]',
        'bg-bg-light',
        'rounded-lg-10',
        'p-[8.5px]',
        'shadow-[inset_0_0_0_0.5px_var(--color-border-transparent-medium),var(--shadow-md)]',
      ]),
    )
    expectToken('bg-light')
    expectToken('border-transparent-medium')
  })

  it('title and sub-text: cap-trimmed, 14px apart, the sub-text 240px with 6px under it', () => {
    render(<BannerLarge title="Job assigned" subText="The Data Analyst role has been assigned" />)
    const title = screen.getByText('Job assigned')
    expect(classes(title)).toEqual(
      expect.arrayContaining(['text-trim-cap-lines', 'font-semibold', 'text-text-primary']),
    )
    expect(classes(title.parentElement)).toEqual(
      expect.arrayContaining(['gap-[14px]', 'py-[3px]', 'pl-[3px]']),
    )
    expect(classes(title.parentElement!.parentElement)).toEqual(
      expect.arrayContaining(['gap-[7px]', 'pt-[5px]', 'pr-[5px]', 'pb-[5px]', 'pl-[3px]']),
    )
    expect(classes(screen.getByText(/Data Analyst/))).toEqual(
      expect.arrayContaining([
        'w-[240px]',
        'pb-[6px]',
        'text-trim-cap-lines',
        'text-text-secondary',
      ]),
    )
  })

  it('top button is Tertiary, close is light-w-hover with the x-mark, the group is secondary then primary at 24px', () => {
    render(
      <BannerLarge
        title="Job assigned"
        topAction={{ label: 'View', onClick: noop }}
        secondaryAction={{ label: 'Cancel', onClick: noop }}
        primaryAction={{ label: 'Open', onClick: noop }}
      />,
    )
    expect(classes(screen.getByRole('button', { name: 'View' }))).toContain(
      'text-text-btn-default-tertiary',
    )
    const close = screen.getByRole('button', { name: 'Dismiss' })
    expect(classes(close)).toEqual(
      expect.arrayContaining(['text-text-tertiary', 'hover:bg-bg-transparent-light']),
    )
    expect(mask(close.querySelector('[style*="x-mark-solid"]')!)).toContain('width: 14px')
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    const open = screen.getByRole('button', { name: 'Open' })
    expect(classes(cancel)).toEqual(
      expect.arrayContaining(['text-text-flow-btn-secondary', 'h-[24px]!']),
    )
    expect(classes(open)).toEqual(
      expect.arrayContaining(['text-text-flow-btn-primary', 'h-[24px]!']),
    )
    expect(cancel.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(classes(cancel.parentElement)).toEqual(
      expect.arrayContaining(['gap-[6px]', 'pr-[8px]', 'pb-[8px]']),
    )
  })

  it('leaves out what is not passed', () => {
    render(<BannerLarge title="Saved" showIcon={false} showCloseButton={false} />)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(screen.getByRole('status').querySelector('[style*="mask"]')).toBeNull()
  })
})

describe('logo matches Figma (5165:104242)', () => {
  it('mark and wordmark touch; letters keep Figma widths and overlap', () => {
    for (const size of ['sm', 'lg'] as const) {
      const { unmount } = render(<Logo size={size} />)
      const logo = screen.getByRole('img', { name: 'Open HR' })
      const mark = logo.children[0]!
      const wordmark = logo.children[1]!
      expect(classes(mark)).toContain(`size-[${LOGO[size].mark}px]`)
      expect(classes(wordmark).some((x) => x.startsWith('ml-'))).toBe(false)
      const w = LOGO[size].wordmark
      expect(classes(wordmark)).toEqual(
        expect.arrayContaining([
          `gap-[${w.gap}px]`,
          `px-[${w.padding.x}px]`,
          `py-[${w.padding.y}px]`,
          `shadow-[inset_0_0_0_${w.stroke}px_var(--color-border-transparent-strong)]`,
        ]),
      )
      const letters = wordmark.querySelectorAll('span > span')
      expect(Array.from(letters, (l) => l.textContent).join('')).toBe('OPENHR')
      for (const letter of Array.from(letters)) {
        const width = w.letters[letter.textContent as keyof typeof w.letters]
        expect(classes(letter)).toEqual(expect.arrayContaining([`w-[${width}px]`, 'text-trim-cap']))
      }
      expect(classes(letters[0]!.parentElement)).toContain(`-space-x-[${-w.letterGap}px]`)
      unmount()
    }
  })
})
