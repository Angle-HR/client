import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { TextButton } from '../button/text-button'
import { TabItem } from '../tabs/tab-item'
import { Tabs } from '../tabs/tabs'
import {
  TAB_COUNTER,
  TAB_ITEM_FIGMA_NAMES,
  TAB_ITEM_LAYOUT,
  TAB_ITEM_MOTION,
  TAB_ITEM_STATES,
  TABS_BAR,
  type TabItemFigmaState,
} from '../tabs/tabs.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

const RADIUS: Record<number, string> = { 10: 'rounded-t-lg-10', 8: 'rounded-t-sm-8' }

function renderItem(state: TabItemFigmaState) {
  const selected = state === 'selected' || state === 'selectedHover'
  const pinned = state === 'hover' || state === 'selectedHover' ? 'hover' : undefined
  render(<TabItem label="Drafts" count={12} selected={selected} state={pinned} />)
  return screen.getByRole('tab')
}

describe('Tab-item matches Figma (6774:120348)', () => {
  for (const state of Object.keys(TAB_ITEM_STATES) as TabItemFigmaState[]) {
    const spec = TAB_ITEM_STATES[state]
    it(`${TAB_ITEM_FIGMA_NAMES[state]}: ${spec.bg} fill, ${spec.underline ?? 'no'} underline, ${spec.label} label, r${TAB_ITEM_LAYOUT.radius[state]}`, () => {
      const tab = renderItem(state)
      const c = classes(tab)
      expect(c).toEqual(expect.arrayContaining(['h-[37px]', 'px-[12px]', 'items-center']))
      expect(c).toContain(RADIUS[TAB_ITEM_LAYOUT.radius[state]])
      if (spec.bg === 'transparent') expect(c.some((x) => /^bg-/.test(x))).toBe(false)
      else expect(c).toContain(`bg-${spec.bg}`)
      expect(c).toContain(`text-${spec.label}`)
      if (spec.underline)
        expect(c).toEqual(
          expect.arrayContaining([
            'after:absolute',
            'after:inset-x-0',
            'after:bottom-0',
            'after:h-px',
            `after:bg-${spec.underline}`,
          ]),
        )
      else expect(c.some((x) => x.startsWith('after:'))).toBe(false)
    })
  }

  it('real hover gives the hover fill, 8px corners and text/primary', () => {
    const tab = renderItem('rest')
    expect(classes(tab)).toEqual(
      expect.arrayContaining([
        `hover:bg-${TAB_ITEM_STATES.hover.bg}`,
        'hover:rounded-t-sm-8',
        `hover:text-${TAB_ITEM_STATES.hover.label}`,
      ]),
    )
  })

  it('a selected tab hovers to the on-hover look', () => {
    const tab = renderItem('selected')
    expect(classes(tab)).toEqual(
      expect.arrayContaining([
        `hover:bg-${TAB_ITEM_STATES.selectedHover.bg}`,
        'hover:rounded-t-sm-8',
      ]),
    )
  })

  it('motion: 50ms ease in / ease out unselected, 100ms ease out in (300ms in Figma) and instant out when selected', () => {
    const rest = classes(renderItem('rest'))
    expect(rest).toEqual(
      expect.arrayContaining([
        'transition-[background-color,border-radius,color]',
        'duration-[50ms]',
        'ease-figma-out',
        'hover:ease-figma-in',
      ]),
    )
    document.body.innerHTML = ''
    const selected = classes(renderItem('selected'))
    expect(selected).toEqual(
      expect.arrayContaining([
        'transition-[background-color,border-radius]',
        'duration-0',
        `hover:duration-${TAB_ITEM_MOTION.selectedHoverIn.ms}`,
        'hover:ease-figma-out',
      ]),
    )
    // Selecting is instant: the underline never transitions.
    expect(selected.some((x) => x.startsWith('after:transition'))).toBe(false)
  })

  it('label: Inter/Body/xS/Medium trimmed to cap height', () => {
    renderItem('rest')
    const label = screen.getByText('Drafts')
    expect(classes(label)).toEqual(
      expect.arrayContaining(['text-trim-cap', 'text-body-xs', 'font-medium']),
    )
    // Label and counter: 3px apart, bottom-aligned.
    expect(classes(label.parentElement!)).toEqual(
      expect.arrayContaining(['flex', 'items-end', `gap-[${TAB_ITEM_LAYOUT.gap}px]`]),
    )
  })

  for (const state of Object.keys(TAB_ITEM_STATES) as TabItemFigmaState[])
    it(`counter (${TAB_ITEM_FIGMA_NAMES[state]}): Caption/M Regular, dot and number ${TAB_COUNTER.number.colour}, 3px apart`, () => {
      renderItem(state)
      const number = screen.getByText('12')
      const counter = number.parentElement!
      expect(classes(counter)).toEqual(
        expect.arrayContaining([
          'flex',
          'items-center',
          `gap-[${TAB_COUNTER.gap}px]`,
          'text-caption-m',
          'font-normal',
          `text-${TAB_COUNTER.number.colour}`,
        ]),
      )
      // Nothing re-colours the number or the dot (the old code made it secondary when selected).
      for (const part of counter.children) {
        expect(classes(part)).toContain('text-trim-cap')
        expect(classes(part).some((x) => x.startsWith('text-text-'))).toBe(false)
      }
      expect(counter.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    })

  it('no counter when count is omitted', () => {
    render(<TabItem label="Details" />)
    expect(screen.getByRole('tab').textContent).toBe('Details')
  })

  it('nothing Figma lacks, except the labelled keyboard focus', () => {
    for (const state of Object.keys(TAB_ITEM_STATES) as TabItemFigmaState[]) {
      document.body.innerHTML = ''
      const c = classes(renderItem(state))
      expect(c.some((x) => /(^|:)(ring|shadow|opacity)-/.test(x))).toBe(false)
      // Outlines only on keyboard focus (not in Figma, see tab-item.tsx).
      expect(
        c
          .filter((x) => x.includes('outline') && x !== 'outline-none')
          .every((x) => x.startsWith('focus-visible:')),
      ).toBe(true)
    }
  })
})

describe('Tab bar matches Figma (7229:133362)', () => {
  const tabs = [
    { key: 'all', label: 'All Job Listing', count: 32 },
    { key: 'drafts', label: 'Drafts', count: 12 },
    { key: 'archived', label: 'Archived', count: 2 },
    { key: 'templates', label: 'Templates', count: 2 },
  ]

  it('41px, clipped, 0.5px bottom hairline, 37px row on the bottom edge', () => {
    const { container } = render(
      <Tabs
        tabs={tabs}
        value="all"
        onValueChange={() => undefined}
        trailing={<span>Actions</span>}
      />,
    )
    const bar = container.firstElementChild!
    expect(classes(bar)).toEqual(
      expect.arrayContaining([
        `h-[${TABS_BAR.height}px]`,
        'items-end',
        'justify-between',
        'overflow-clip',
        `shadow-[inset_0_-${TABS_BAR.stroke.width}px_0_0_var(--color-${TABS_BAR.stroke.token})]`,
      ]),
    )
    expect(classes(bar).some((x) => x.startsWith('border'))).toBe(false)
    const [start, end] = [...bar.children]
    expect(classes(start!)).toEqual(
      expect.arrayContaining([
        `h-[${TABS_BAR.row.height}px]`,
        `px-[${TABS_BAR.start.paddingX}px]`,
        'items-center',
      ]),
    )
    expect(classes(screen.getByRole('tablist'))).toContain(`gap-[${TABS_BAR.tabs.gap}px]`)
    expect(classes(end!)).toEqual(
      expect.arrayContaining([
        `h-[${TABS_BAR.row.height}px]`,
        `px-[${TABS_BAR.end.paddingX}px]`,
        `gap-[${TABS_BAR.end.gap}px]`,
        'items-center',
      ]),
    )
  })

  it('every Figma variant: exactly one tab selected', () => {
    for (const key of ['all', 'drafts', 'archived', 'templates']) {
      document.body.innerHTML = ''
      render(<Tabs tabs={tabs} value={key} onValueChange={() => undefined} />)
      const selected = screen
        .getAllByRole('tab')
        .filter((t) => t.getAttribute('aria-selected') === 'true')
      expect(selected).toHaveLength(1)
      expect(selected[0]!.textContent).toContain(tabs.find((t) => t.key === key)!.label)
    }
  })

  it('arrow keys, Home and End select and focus; clicking the selected tab keeps it selected', () => {
    function Harness() {
      const [value, setValue] = useState('all')
      return <Tabs aria-label="Jobs" tabs={tabs} value={value} onValueChange={setValue} />
    }
    render(<Harness />)
    const list = screen.getByRole('tablist', { name: 'Jobs' })
    const tab = (name: string) => screen.getByRole('tab', { name: new RegExp(name) })
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(tab('Drafts')).toHaveAttribute('aria-selected', 'true')
    expect(tab('Drafts')).toHaveFocus()
    fireEvent.keyDown(list, { key: 'End' })
    expect(tab('Templates')).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(tab('All Job Listing')).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    expect(tab('Templates')).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(list, { key: 'Home' })
    expect(tab('All Job Listing')).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(tab('All Job Listing'))
    expect(tab('All Job Listing')).toHaveAttribute('aria-selected', 'true')
    // Roving tabindex: only the selected tab is in the tab order.
    expect(screen.getAllByRole('tab').filter((t) => t.tabIndex === 0)).toHaveLength(1)
  })

  it('clicking a tab reports its key', () => {
    const onValueChange = vi.fn()
    render(<Tabs tabs={tabs} value="all" onValueChange={onValueChange} />)
    fireEvent.click(screen.getByRole('tab', { name: /Archived/ }))
    expect(onValueChange).toHaveBeenCalledWith('archived')
  })

  it('every colour it uses exists and is mapped', () => {
    const used = [
      ...Object.values(TAB_ITEM_STATES).flatMap((s) => [s.bg, s.underline, s.label]),
      TAB_COUNTER.number.colour,
      TAB_COUNTER.dot.colour,
      TABS_BAR.stroke.token,
    ].filter((t): t is string => !!t && t !== 'transparent')
    for (const token of new Set(used)) {
      expect(tokens, token).toContain(`--${token}:`)
      expect(globals, token).toContain(`--color-${token}:`)
    }
  })
})

describe('Jobs bar slot content (Tab/Tab instances)', () => {
  it('Text Button iconLeftSize sizes the left icon box (Figma 11px icons at 12px text)', () => {
    render(
      <TextButton size="sm" wrapped underline="never" iconLeft={<i />} iconLeftSize={11}>
        Filter
      </TextButton>,
    )
    const box = screen.getByRole('button').firstElementChild as HTMLElement
    expect(box.style.width).toBe('11px')
    expect(box.style.height).toBe('11px')
  })
})
