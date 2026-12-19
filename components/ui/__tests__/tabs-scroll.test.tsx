import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Tabs } from '@/components/ui'
import { cutEdges, FADE_PX, fadeMask, revealScroll } from '@/components/ui/tabs/tab-scroll'
import { forAll, gen } from '@/lib/testing/property'

// Not in Figma: tabs that don't fit scroll sideways, fade where cut off, and
// keep the selected tab in view (tab-scroll.ts, tabs.tsx).

const layout = gen.map(
  gen.tuple(
    gen.int(50, 800),
    gen.int(0, 2400),
    gen.int(20, 240),
    gen.int(0, 1000),
    gen.int(0, 1000),
  ),
  ([clientWidth, extra, width, at, scrolled]) => {
    const scrollWidth = clientWidth + extra
    const tabStart = Math.round(((scrollWidth - Math.min(width, scrollWidth)) * at) / 1000)
    const tabEnd = Math.min(scrollWidth, tabStart + width)
    const scrollLeft = Math.round((extra * scrolled) / 1000)
    return { clientWidth, scrollWidth, tabStart, tabEnd, scrollLeft }
  },
)

describe('revealScroll', () => {
  it('stays within the scrollable range', () => {
    forAll(layout, ({ clientWidth, scrollWidth, tabStart, tabEnd, scrollLeft }) => {
      const next = revealScroll(tabStart, tabEnd, scrollLeft, clientWidth, scrollWidth)
      expect(next).toBeGreaterThanOrEqual(0)
      expect(next).toBeLessThanOrEqual(scrollWidth - clientWidth)
    })
  })

  it('shows the whole tab whenever it fits with both fades', () => {
    forAll(layout, ({ clientWidth, scrollWidth, tabStart, tabEnd, scrollLeft }) => {
      if (tabEnd - tabStart + 2 * FADE_PX > clientWidth) return
      const next = revealScroll(tabStart, tabEnd, scrollLeft, clientWidth, scrollWidth)
      expect(next).toBeLessThanOrEqual(tabStart)
      expect(tabEnd).toBeLessThanOrEqual(next + clientWidth)
    })
  })

  it('clears the fades too, unless that would scroll past an end', () => {
    forAll(layout, ({ clientWidth, scrollWidth, tabStart, tabEnd, scrollLeft }) => {
      if (tabEnd - tabStart + 2 * FADE_PX > clientWidth) return
      const next = revealScroll(tabStart, tabEnd, scrollLeft, clientWidth, scrollWidth)
      const max = scrollWidth - clientWidth
      if (next > 0) expect(tabStart - FADE_PX).toBeGreaterThanOrEqual(next)
      if (next < max) expect(tabEnd + FADE_PX).toBeLessThanOrEqual(next + clientWidth)
    })
  })

  it('does not move when the tab is already in view and clear of the fades', () => {
    forAll(layout, ({ clientWidth, scrollWidth, tabStart, tabEnd, scrollLeft }) => {
      const clear = tabStart - FADE_PX >= scrollLeft && tabEnd + FADE_PX <= scrollLeft + clientWidth
      if (!clear) return
      expect(revealScroll(tabStart, tabEnd, scrollLeft, clientWidth, scrollWidth)).toBe(scrollLeft)
    })
  })

  it('shows the start of a tab too wide for the area', () => {
    forAll(layout, ({ clientWidth, scrollWidth, tabStart, tabEnd, scrollLeft }) => {
      if (tabEnd - tabStart + 2 * FADE_PX <= clientWidth) return
      const next = revealScroll(tabStart, tabEnd, scrollLeft, clientWidth, scrollWidth)
      expect(next).toBeLessThanOrEqual(tabStart)
      expect(tabStart).toBeLessThan(next + clientWidth)
    })
  })
})

describe('cutEdges and fadeMask', () => {
  it('fades an edge exactly when more than a pixel is hidden past it', () => {
    forAll(layout, ({ clientWidth, scrollWidth, scrollLeft }) => {
      const edges = cutEdges(scrollLeft, clientWidth, scrollWidth)
      expect(edges.start).toBe(scrollLeft > 1)
      expect(edges.end).toBe(scrollWidth - (scrollLeft + clientWidth) > 1)
    })
  })

  it('has no mask when everything fits, and a fade only on the cut side', () => {
    expect(fadeMask({ start: false, end: false })).toBeUndefined()
    expect(fadeMask({ start: false, end: true })).toBe(
      'linear-gradient(to right, black, black calc(100% - 24px), transparent)',
    )
    expect(fadeMask({ start: true, end: false })).toBe(
      'linear-gradient(to right, transparent, black 24px, black)',
    )
    expect(fadeMask({ start: true, end: true })).toBe(
      'linear-gradient(to right, transparent, black 24px, black calc(100% - 24px), transparent)',
    )
  })
})

// jsdom has no layout, so the scroll area's sizes and the tabs' positions are
// stubbed: an area 200px wide holding five 100px tabs. jsdom drops mask-image,
// so these check the cut-edge markers; the mask itself is checked above.
const TABS = ['One', 'Two', 'Three', 'Four', 'Five'].map((label, i) => ({
  key: String(i),
  label,
}))
const isArea = (el: Element): boolean => el.classList.contains('overflow-x-auto')

function stubLayout(): void {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return isArea(this) ? 200 : 0
  })
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return isArea(this) ? 500 : 0
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const area = this.closest('.overflow-x-auto') as HTMLElement | null
    const shift = area?.scrollLeft ?? 0
    const index = TABS.findIndex((tab) => tab.label === this.textContent)
    const left = isArea(this) ? 0 : this.getAttribute('role') === 'tab' ? index * 100 - shift : 0
    const width = isArea(this) ? 200 : this.getAttribute('role') === 'tab' ? 100 : 0
    return {
      left,
      right: left + width,
      width,
      top: 0,
      bottom: 37,
      height: 37,
      x: left,
      y: 0,
    } as DOMRect
  })
}

afterEach(() => vi.restoreAllMocks())

function area(): HTMLElement {
  return screen.getByRole('tablist').closest('.overflow-x-auto') as HTMLElement
}

describe('Tabs that do not fit', () => {
  it('scroll in their own space, with no scrollbar, while the actions keep their width', () => {
    render(
      <Tabs
        tabs={TABS}
        value="0"
        onValueChange={vi.fn()}
        aria-label="Stages"
        trailing={<span>Sort</span>}
      />,
    )
    const classes = area().className.split(/\s+/)
    expect(classes).toEqual(
      expect.arrayContaining([
        'min-w-0',
        'overflow-x-auto',
        'overscroll-x-contain',
        '[scrollbar-width:none]',
        '[&::-webkit-scrollbar]:hidden',
      ]),
    )
    expect(screen.getByRole('tablist').className.split(/\s+/)).toContain('shrink-0')
    expect((screen.getByText('Sort').parentElement as HTMLElement).className).toMatch(
      /\bshrink-0\b/,
    )
  })

  it('fade the end while more tabs wait past it, then the start once scrolled', () => {
    stubLayout()
    render(<Tabs tabs={TABS} value="0" onValueChange={vi.fn()} aria-label="Stages" />)
    expect(area()).toHaveAttribute('data-cut-end')
    expect(area()).not.toHaveAttribute('data-cut-start')

    area().scrollLeft = 150
    fireEvent.scroll(area())
    expect(area()).toHaveAttribute('data-cut-start')
    expect(area()).toHaveAttribute('data-cut-end')

    area().scrollLeft = 300
    fireEvent.scroll(area())
    expect(area()).toHaveAttribute('data-cut-start')
    expect(area()).not.toHaveAttribute('data-cut-end')
  })

  it('have no fade when everything fits', () => {
    render(<Tabs tabs={TABS.slice(0, 2)} value="0" onValueChange={vi.fn()} aria-label="Stages" />)
    expect(area()).not.toHaveAttribute('data-cut-start')
    expect(area()).not.toHaveAttribute('data-cut-end')
  })

  it('scroll the selected tab into view, clear of the fade, with no animation', () => {
    stubLayout()
    const { rerender } = render(
      <Tabs tabs={TABS} value="0" onValueChange={vi.fn()} aria-label="Stages" />,
    )
    expect(area().scrollLeft).toBe(0)
    // "Four" spans 300 to 400: shown with 24px to spare at the end.
    rerender(<Tabs tabs={TABS} value="3" onValueChange={vi.fn()} aria-label="Stages" />)
    expect(area().scrollLeft).toBe(400 + FADE_PX - 200)
    // Back to "Two" (100 to 200): its start comes back into view.
    rerender(<Tabs tabs={TABS} value="1" onValueChange={vi.fn()} aria-label="Stages" />)
    expect(area().scrollLeft).toBe(100 - FADE_PX)
  })
})
