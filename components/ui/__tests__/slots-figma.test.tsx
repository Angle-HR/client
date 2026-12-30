import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Slots, type SlotsShadow } from '../slots/slots'
import {
  SLOTS_FADE,
  SLOTS_SHADOWS,
  SLOTS_VARIANTS,
  type SlotsFigmaShadow,
} from '../slots/slots.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const shadows = readFileSync(join(process.cwd(), 'styles/design-system/shadows.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/)

const SHADOW: Record<SlotsFigmaShadow, SlotsShadow> = {
  'x-small': 'xsmall',
  small: 'small',
  medium: 'medium',
  large: 'large',
}

describe('Slots matches Figma (2406:27187)', () => {
  for (const v of SLOTS_VARIANTS)
    it(`${v.padding} padding, ${v.gap}px gap, ${v.bg}, ${v.shadow}: ${v.pad.join('/')} padding, r${v.radius}, ${v.fill}, ${v.stroke}`, () => {
      const { container } = render(
        <Slots
          background={v.bg}
          padding={v.padding === '8px' ? 'default' : 'tight'}
          shadow={SHADOW[v.shadow]}
        >
          <p>A</p>
          <p>B</p>
        </Slots>,
      )
      const card = container.firstElementChild!
      expect(classes(card)).toEqual(
        expect.arrayContaining([
          'overflow-clip',
          v.radius === 14 ? 'rounded-xl-14' : 'rounded-lg-10',
          `bg-${v.fill}`,
          'outline-[0.5px]',
          '-outline-offset-[0.5px]',
          `outline-${v.stroke}`,
          SLOTS_SHADOWS[v.shadow].token,
        ]),
      )
      const slot = card.firstElementChild!
      const [t, r, , l] = v.pad
      const pad = t === r ? [`p-[${t}px]`] : [`px-[${l}px]`, `py-[${t}px]`]
      expect(classes(slot)).toEqual(expect.arrayContaining(['flex', 'flex-col', ...pad]))
      if (v.gap) expect(classes(slot)).toContain('gap-[4px]')
      else expect(classes(slot).some((c) => c.startsWith('gap-'))).toBe(false)
    })

  it('every shadow token holds the value of its Figma effect style', () => {
    for (const { token, value } of Object.values(SLOTS_SHADOWS)) {
      expect(globals).toContain(`--${token}: var(--${token})`)
      expect(shadows).toContain(`--${token}: ${value};`)
    }
  })

  it('every colour it uses is mapped', () => {
    const tokens = [
      ...SLOTS_VARIANTS.flatMap((v) => [v.fill, v.stroke]),
      SLOTS_FADE.edge,
      SLOTS_FADE.inner,
      SLOTS_FADE.icon.colour,
    ]
    for (const token of tokens) expect(globals, token).toContain(`--color-${token}:`)
  })
})

describe('Slots scroll hints match Figma (4983:74482)', () => {
  function overflow(el: HTMLElement, scrollTop: number) {
    Object.defineProperties(el, {
      scrollHeight: { configurable: true, value: 400 },
      clientHeight: { configurable: true, value: 100 },
      scrollTop: { configurable: true, writable: true, value: scrollTop },
    })
  }

  it(`a ${SLOTS_FADE.height}px fade at the bottom from the menu's colour to clear, with a ${SLOTS_FADE.icon.size}px chevron ${SLOTS_FADE.icon.inset}px in; no top fade`, () => {
    const { container } = render(
      <Slots scrollable>
        <p>content</p>
      </Slots>,
    )
    const scroller = container.firstElementChild!.firstElementChild as HTMLElement
    // Not in Figma: scrolling past the end doesn't carry on into the page.
    expect(classes(scroller)).toEqual(
      expect.arrayContaining(['overflow-y-auto', 'overscroll-contain']),
    )
    overflow(scroller, 150)
    act(() => {
      scroller.dispatchEvent(new Event('scroll'))
    })
    // Left out on request: Figma's top fade, even when scrolled down.
    expect(container.querySelector('[data-slots-fade="top"]')).toBeNull()
    const bottom = container.querySelector('[data-slots-fade="bottom"]')!
    expect(classes(bottom)).toEqual(
      expect.arrayContaining([
        'absolute',
        // 0.5px in, so the panel's hairline shows round it (the user's report, 30 Dec).
        'inset-x-[0.5px]',
        'h-[28px]',
        // Not Figma's inverted tokens (the user's call, 29 Dec): the fade
        // starts from the menu's own colour, so dark mode has no darker band.
        'from-(--fade-surface,var(--color-bg-light))',
        'to-transparent',
        `text-${SLOTS_FADE.icon.colour}`,
        'opacity-100',
        'bottom-[0.5px]',
        'rounded-b-[inherit]',
        'bg-gradient-to-t',
        'pb-[3.5px]',
      ]),
    )
    expect(bottom.innerHTML).toContain(SLOTS_FADE.icon.bottom)
    expect(bottom.firstElementChild).toHaveStyle({ width: '10px', height: '10px' })
  })

  it('the bottom fade hides at the end (not in Figma)', () => {
    const { container } = render(
      <Slots scrollable>
        <p>content</p>
      </Slots>,
    )
    const scroller = container.firstElementChild!.firstElementChild as HTMLElement
    overflow(scroller, 0)
    act(() => {
      scroller.dispatchEvent(new Event('scroll'))
    })
    expect(container.querySelector('[data-slots-fade="bottom"]')).toHaveClass('opacity-100')
    overflow(scroller, 300)
    act(() => {
      scroller.dispatchEvent(new Event('scroll'))
    })
    expect(container.querySelector('[data-slots-fade="bottom"]')).toHaveClass('opacity-0')
  })

  it('no fades when the content fits', () => {
    const { container } = render(
      <Slots scrollable>
        <p>content</p>
      </Slots>,
    )
    expect(container.querySelector('[data-slots-fade]')).toBeNull()
  })
})

describe("Figma's Slots example (4983:67818)", () => {
  it('list items fill the slot (Layout sizing: Fill)', async () => {
    const { ListItemDefault } = await import('../list/list-item-default')
    const { container } = render(
      <Slots padding="tight">
        <ul className="flex flex-col">
          <ListItemDefault mainText="Edit role" withIcon={false} />
        </ul>
      </Slots>,
    )
    const item = container.querySelector('li')!
    expect(classes(item)).toContain('w-full')
    expect(classes(item).some((c) => /^w-\[\d+px\]$/.test(c))).toBe(false)
  })
})
