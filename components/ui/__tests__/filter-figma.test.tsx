import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { FilterLogic, FilterSelection, FilteringItem, SortItem, SortSelection } from '../filter'
import {
  FILTER_COLOURS,
  FILTER_ITEM,
  FILTER_LOGIC,
  FILTER_MENU,
  FILTER_MOTION,
  FILTER_SEGMENT,
  FILTER_SELECTION_KINDS,
  FILTER_VISUALS,
  SORT_SELECTION,
  type FilterSelectionKind,
} from '../filter/filter.figma'
import { FloatingInput, FloatingInputSearch, FloatingInputSection } from '../floating-input'
import { ListItemDefault } from '../list'

const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
const maskOf = (el: Element) => (el as HTMLElement).style.maskImage

/** The corner classes a segment should have, from Figma's [tl, tr, br, bl]. */
function cornerClasses(radius: readonly number[]): string[] {
  const [tl, tr, br, bl] = radius
  if (tl === 6 && bl === 6 && tr === 0 && br === 0) return ['rounded-l-sm-6']
  if (tr === 6 && br === 6 && tl === 0 && bl === 0) return ['rounded-r-sm-6']
  if (radius.every((r) => r === 0)) return []
  throw new Error(`no class for corners ${radius.join('/')}`)
}
const corners = (c: string[]) => c.filter((x) => /^rounded/.test(x))

/** What every segment shares: 22px, 6px each side, Body/S, no stroke, no motion. */
function expectSegmentBase(c: string[]) {
  expect(c).toContain(`h-[${FILTER_SEGMENT.height}px]`)
  expect(c).toContain(`px-[${FILTER_SEGMENT.padding.x}px]`)
  expect(c).toContain('items-center')
  expect(c).toContain('text-body-s')
  expect(c).toContain('whitespace-nowrap')
  expect(c.some((x) => /^(border|shadow|ring|opacity)/.test(x))).toBe(false)
  // Hover and Open are instant in Figma.
  expect(c.some((x) => /^(transition|duration|ease)/.test(x))).toBe(false)
  // Rest has no fill.
  expect(c.some((x) => /^bg-/.test(x))).toBe(false)
}

function renderSelection(kind: FilterSelectionKind, props: Record<string, unknown> = {}) {
  const visual = kind === 'icon' ? <span data-testid="glyph" /> : <span data-testid="avatar" />
  render(
    <FilterSelection
      kind={kind}
      visual={visual}
      aria-label={kind === 'close' ? 'Remove filter' : undefined}
      {...props}
    >
      Alice
    </FilterSelection>,
  )
}

describe('Filter-selection matches Figma (8290:527645)', () => {
  for (const kind of Object.keys(FILTER_SELECTION_KINDS) as FilterSelectionKind[]) {
    const spec = FILTER_SELECTION_KINDS[kind]
    it(`${kind}: ${spec.gap}px gap, corners ${spec.radius.join('/')}, hover bg/Transparent/light, instant`, () => {
      renderSelection(kind)
      const c = classes(screen.getByRole('button'))
      expectSegmentBase(c)
      expect(c).toContain(`gap-[${spec.gap}px]`)
      expect(corners(c)).toEqual(cornerClasses(spec.radius))
      expect(c).toContain(`hover:bg-${FILTER_SEGMENT.hoverBg}`)
      expect(c).toContain('text-text-secondary')
      // Figma's hover keeps the text colour.
      expect(c.some((x) => x.startsWith('hover:text-'))).toBe(false)
    })
  }

  it('Hover and Open pinned: bg/Transparent/light; Rest has no fill', () => {
    const { rerender } = render(<FilterSelection state="hover">Alice</FilterSelection>)
    expect(classes(screen.getByRole('button'))).toContain('bg-bg-transparent-light')
    rerender(<FilterSelection state="open">Alice</FilterSelection>)
    expect(classes(screen.getByRole('button'))).toContain('bg-bg-transparent-light')
    rerender(<FilterSelection state="rest">Alice</FilterSelection>)
    expect(classes(screen.getByRole('button')).some((x) => /^bg-/.test(x))).toBe(false)
  })

  it('open: aria-expanded, which gives the Open fill', () => {
    render(<FilterSelection open>Alice</FilterSelection>)
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(classes(button)).toContain('aria-expanded:bg-bg-transparent-light')
  })

  it('a segment with a menu says when it is closed; one without says nothing', () => {
    const { rerender } = render(<FilterSelection open={false}>Alice</FilterSelection>)
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false')
    rerender(<FilterSelection>Alice</FilterSelection>)
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-expanded')
  })

  it('Hoverable = No: a plain label, square corners, no hover', () => {
    renderSelection('icon', { hoverable: false })
    expect(screen.queryByRole('button')).toBeNull()
    const segment = screen.getByText('Alice').parentElement as HTMLElement
    const c = classes(segment)
    expectSegmentBase(c)
    expect(corners(c)).toEqual(cornerClasses(FILTER_SELECTION_KINDS.icon.radiusNotHoverable ?? []))
    expect(c.some((x) => x.startsWith('hover:'))).toBe(false)
  })

  it('label: Body/S Regular, text/Secondary, trimmed to cap height', () => {
    renderSelection('avatar')
    const label = screen.getByText('Alice')
    expect(classes(label)).toContain('text-trim-cap')
    expect(classes(screen.getByRole('button'))).toContain('font-normal')
  })

  it(`icon: a ${FILTER_VISUALS.icon.size}px box in text/Tetiary`, () => {
    renderSelection('icon')
    const box = screen.getByTestId('glyph').parentElement as HTMLElement
    expect(classes(box)).toEqual(
      expect.arrayContaining([
        `size-[${FILTER_VISUALS.icon.size}px]`,
        `text-${FILTER_VISUALS.icon.token}`,
      ]),
    )
  })

  it('avatar: the slot takes the avatar (or stack) as it is, untinted', () => {
    renderSelection('avatar')
    const box = screen.getByTestId('avatar').parentElement as HTMLElement
    expect(classes(box).some((x) => x.startsWith('text-') || x.startsWith('size-'))).toBe(false)
  })

  it('Show-Icon/Avatar off: no visual', () => {
    render(<FilterSelection kind="icon">Alice</FilterSelection>)
    expect(screen.getByRole('button').querySelector('[data-part="visual"]')).toBeNull()
  })

  it(`loading: a ${FILTER_VISUALS.loading.width}×${FILTER_VISUALS.loading.height} skeleton bar with ${FILTER_VISUALS.loading.radius}px corners, no label, busy`, () => {
    renderSelection('loading', { 'aria-label': 'Loading' })
    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByText('Alice')).toBeNull()
    const bar = button.firstElementChild as HTMLElement
    expect(classes(bar)).toEqual(
      expect.arrayContaining([
        'h-[14px]',
        'w-[40px]',
        'rounded-xs-4',
        'from-bg-gradient-transparent-light',
        'to-bg-gradient-transparent-lighter',
      ]),
    )
  })

  it(`close: the ${FILTER_VISUALS.close.size}px ${FILTER_VISUALS.close.icon} in text/Secondary`, () => {
    renderSelection('close')
    const button = screen.getByRole('button', { name: 'Remove filter' })
    const box = button.firstElementChild as HTMLElement
    expect(classes(box)).toEqual(
      expect.arrayContaining(['size-[12px]', `text-${FILTER_VISUALS.close.token}`]),
    )
    expect(maskOf(box.firstElementChild as Element)).toContain(`${FILTER_VISUALS.close.icon}.svg`)
    expect(screen.queryByText('Alice')).toBeNull()
  })

  it('keyboard focus (not in Figma): the hover fill and a 1px blue inside outline', () => {
    renderSelection('avatar')
    expect(classes(screen.getByRole('button'))).toEqual(
      expect.arrayContaining([
        'focus-visible:bg-bg-transparent-light',
        'focus-visible:outline-1',
        'focus-visible:-outline-offset-1',
        'focus-visible:outline-bg-selection-controls-selected',
      ]),
    )
  })
})

describe('Filter-logic matches Figma (8297:528784)', () => {
  it('"by" in text/Tetiary, 2px gap, square corners, hover bg/Transparent/light', () => {
    render(<FilterLogic />)
    const button = screen.getByRole('button', { name: 'by' })
    const c = classes(button)
    expectSegmentBase(c)
    expect(c).toContain(`gap-[${FILTER_LOGIC.gap}px]`)
    expect(c).toContain(`text-${FILTER_LOGIC.label}`)
    expect(c).not.toContain('text-text-secondary')
    expect(corners(c)).toEqual([])
    expect(c).toContain('hover:bg-bg-transparent-light')
    expect(classes(screen.getByText('by'))).toContain('text-trim-cap')
  })

  it('Hover and Open pinned: bg/Transparent/light', () => {
    const { rerender } = render(<FilterLogic state="hover" />)
    expect(classes(screen.getByRole('button'))).toContain('bg-bg-transparent-light')
    rerender(<FilterLogic state="open" />)
    expect(classes(screen.getByRole('button'))).toContain('bg-bg-transparent-light')
  })
})

describe('Sort-selection matches Figma (8440:558957)', () => {
  it(`icon: ${SORT_SELECTION.gap}px gap, left corners 6, the order's bars-arrow in text/Tetiary`, () => {
    render(<SortSelection>Total Applicant</SortSelection>)
    const button = screen.getByRole('button')
    const c = classes(button)
    expectSegmentBase(c)
    expect(c).toContain(`gap-[${SORT_SELECTION.gap}px]`)
    expect(corners(c)).toEqual(cornerClasses(SORT_SELECTION.radius))
    expect(c).toContain('text-text-secondary')
    const box = button.querySelector('[data-part="visual"]') as HTMLElement
    expect(classes(box)).toEqual(expect.arrayContaining(['size-[14px]', 'text-text-tertiary']))
    // Figma's default order is Descending.
    expect(maskOf(box.firstElementChild as Element)).toContain(
      `${SORT_SELECTION.icon.descending}.svg`,
    )
  })

  it('Ascending points the bars up', () => {
    render(<SortSelection order="ascending">Total Applicant</SortSelection>)
    const box = screen.getByRole('button').querySelector('[data-part="visual"]') as HTMLElement
    expect(maskOf(box.firstElementChild as Element)).toContain(
      `${SORT_SELECTION.icon.ascending}.svg`,
    )
  })

  it("Loading and Close are Filter-selection's", () => {
    render(
      <>
        <SortSelection kind="loading" aria-label="Loading" />
        <SortSelection kind="close" aria-label="Remove sort" />
      </>,
    )
    expect(classes(screen.getByRole('button', { name: 'Loading' }))).toContain('gap-[2px]')
    expect(corners(classes(screen.getByRole('button', { name: 'Remove sort' })))).toEqual([
      'rounded-r-sm-6',
    ])
  })

  it('Show-Icon/Avatar off: no icon', () => {
    render(<SortSelection showIcon={false}>Total Applicant</SortSelection>)
    expect(screen.getByRole('button').querySelector('[data-part="visual"]')).toBeNull()
  })
})

function Chip({ removable = true }: { removable?: boolean }) {
  return (
    <FilteringItem aria-label="Created filter" onRemove={removable ? vi.fn() : undefined}>
      <FilterSelection kind="icon" hoverable={false} visual={<span />}>
        Created
      </FilterSelection>
      <FilterLogic />
      <FilterSelection kind="avatar" visual={<span />}>
        Alice
      </FilterSelection>
    </FilteringItem>
  )
}

describe('Filtering-item matches Figma (8313:531908)', () => {
  it(`${FILTER_ITEM.height}px, ${FILTER_ITEM.radius}px corners, bg/secondary, 1px border/light inside, no padding, no clip`, () => {
    render(<Chip />)
    const chip = screen.getByRole('group', { name: 'Created filter' })
    const c = classes(chip)
    expect(c).toEqual(
      expect.arrayContaining([
        `h-[${FILTER_ITEM.height}px]`,
        `rounded-sm-${FILTER_ITEM.radius}`,
        `bg-${FILTER_ITEM.bg}`,
        'border',
        `border-${FILTER_ITEM.border}`,
      ]),
    )
    expect(c.some((x) => /^(p|px|py|gap)-/.test(x))).toBe(false)
    expect(c.some((x) => /^overflow-(hidden|clip)$/.test(x))).toBe(false)
  })

  it('Removable = Yes: segments, then the x, with a 1px border/notification divider between each', () => {
    render(<Chip />)
    const chip = screen.getByRole('group')
    const dividers = chip.querySelectorAll('svg')
    expect(dividers).toHaveLength(3)
    for (const svg of Array.from(dividers)) {
      expect(classes(svg)).toContain(`stroke-${FILTER_ITEM.divider.token}`)
      expect(svg.querySelector('line')).toHaveAttribute(
        'stroke-width',
        String(FILTER_ITEM.divider.width),
      )
      // Upright: the line runs top to bottom.
      expect(svg.querySelector('line')).toHaveAttribute('y2', '100%')
    }
    expect(screen.getByRole('button', { name: 'Remove filter' })).toBeInTheDocument()
  })

  it('Removable = No: no x, and the values segment keeps square corners (Figma)', () => {
    render(<Chip removable={false} />)
    expect(screen.getByRole('group').querySelectorAll('svg')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Remove filter' })).toBeNull()
    expect(corners(classes(screen.getByRole('button', { name: 'Alice' })))).toEqual([])
  })

  it('the x calls onRemove', () => {
    const onRemove = vi.fn()
    render(
      <FilteringItem onRemove={onRemove} removeLabel="Remove Created filter">
        <FilterLogic />
      </FilteringItem>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Remove Created filter' }))
    expect(onRemove).toHaveBeenCalledOnce()
  })

  it('parts passed in a fragment still get a divider each', () => {
    render(
      <FilteringItem aria-label="Created filter">
        <>
          <FilterLogic />
          <FilterLogic>is</FilterLogic>
        </>
        <FilterLogic>and</FilterLogic>
      </FilteringItem>,
    )
    expect(screen.getByRole('group').querySelectorAll('svg')).toHaveLength(2)
  })
})

describe('Sort-item matches Figma (8440:559552)', () => {
  it('Sort-selection, a divider, then the x', () => {
    const onRemove = vi.fn()
    render(
      <SortItem aria-label="Sort" onRemove={onRemove}>
        <SortSelection order="ascending">Total Applicant</SortSelection>
      </SortItem>,
    )
    const chip = screen.getByRole('group', { name: 'Sort' })
    expect(classes(chip)).toEqual(
      expect.arrayContaining(['h-[24px]', 'rounded-sm-7', 'bg-bg-secondary']),
    )
    expect(chip.querySelectorAll('svg')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Remove sort' }))
    expect(onRemove).toHaveBeenCalledOnce()
  })
})

function LogicPicker({ onPick = vi.fn() }: { onPick?: (value: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <FilterLogic
        open={open}
        onOpenChange={setOpen}
        menu={
          <FloatingInput width={FILTER_MENU.width} listProps={{ 'aria-label': 'Conditions' }}>
            <FloatingInputSection>
              {FILTER_MENU.logicOptions.map((label) => (
                <ListItemDefault
                  key={label}
                  mainText={label}
                  onClick={() => {
                    onPick(label)
                    setOpen(false)
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        }
      />
      <button type="button">Elsewhere</button>
    </>
  )
}

describe('the menu', () => {
  it(`opens ${FILTER_MENU.top}px below the segment's top, left edges level, growing in over ${FILTER_MOTION.open.ms}ms, not Figma's 30ms`, () => {
    render(<LogicPicker />)
    const segment = screen.getByRole('button', { name: 'by' })
    expect(segment).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(segment)
    expect(segment).toHaveAttribute('aria-expanded', 'true')
    const listbox = screen.getByRole('listbox', { name: 'Conditions' })
    const place = listbox.closest('[data-floating-panel]')?.parentElement as HTMLElement
    expect(classes(place)).toEqual(
      expect.arrayContaining([
        'absolute',
        `top-[${FILTER_MENU.top}px]`,
        `left-${FILTER_MENU.left}`,
        `duration-${FILTER_MOTION.open.ms}`,
        FILTER_MOTION.open.easing,
        'origin-top-left',
        'motion-safe:starting:scale-[0.97]',
        'starting:opacity-0',
      ]),
    )
    expect((listbox.closest('[data-floating-panel]') as HTMLElement).style.width).toBe(
      `${FILTER_MENU.width}px`,
    )
  })

  it('a menu without a search takes focus on its list; ↓ and Enter pick (not in Figma)', () => {
    const onPick = vi.fn()
    render(<LogicPicker onPick={onPick} />)
    fireEvent.click(screen.getByRole('button', { name: 'by' }))
    const listbox = screen.getByRole('listbox', { name: 'Conditions' })
    expect(listbox).toHaveFocus()
    fireEvent.keyDown(listbox, { key: 'ArrowDown' })
    fireEvent.keyDown(listbox, { key: 'ArrowDown' })
    const row = screen.getByRole('option', { name: 'Is not' })
    expect(row).toHaveAttribute('data-active')
    expect(listbox).toHaveAttribute('aria-activedescendant', row.id)
    fireEvent.keyDown(listbox, { key: 'Enter' })
    expect(onPick).toHaveBeenCalledWith('Is not')
    // Picking closes the menu and puts focus back on the segment.
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: 'by' })).toHaveFocus()
  })

  it('Space picks too, on the list', () => {
    const onPick = vi.fn()
    render(<LogicPicker onPick={onPick} />)
    fireEvent.click(screen.getByRole('button', { name: 'by' }))
    const listbox = screen.getByRole('listbox')
    fireEvent.keyDown(listbox, { key: 'ArrowUp' })
    fireEvent.keyDown(listbox, { key: ' ' })
    expect(onPick).toHaveBeenCalledWith('On')
  })

  it('Escape closes it and puts focus back on the segment (not in Figma)', () => {
    render(<LogicPicker />)
    fireEvent.click(screen.getByRole('button', { name: 'by' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: 'by' })).toHaveFocus()
  })

  it('a press outside closes it, without taking focus back (not in Figma)', () => {
    render(<LogicPicker />)
    fireEvent.click(screen.getByRole('button', { name: 'by' }))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: 'by' })).not.toHaveFocus()
  })

  it('a press inside keeps it open', () => {
    render(<LogicPicker />)
    fireEvent.click(screen.getByRole('button', { name: 'by' }))
    fireEvent.pointerDown(screen.getByRole('option', { name: 'And' }))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('focus leaving (Tab) closes it', () => {
    render(<LogicPicker />)
    fireEvent.click(screen.getByRole('button', { name: 'by' }))
    const listbox = screen.getByRole('listbox')
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    act(() => {
      fireEvent.blur(listbox, { relatedTarget: elsewhere })
    })
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('a menu with a search keeps the keys in the search', () => {
    function Picker() {
      const [open, setOpen] = useState(true)
      return (
        <FilterSelection
          open={open}
          onOpenChange={setOpen}
          menu={
            <FloatingInput
              width={FILTER_MENU.width}
              search={<FloatingInputSearch aria-label="Search people" />}
              listProps={{ 'aria-label': 'People' }}
            >
              <FloatingInputSection>
                <ListItemDefault mainText="Alice" />
                <ListItemDefault mainText="Dylan" />
              </FloatingInputSection>
            </FloatingInput>
          }
        >
          Alice
        </FilterSelection>
      )
    }
    render(<Picker />)
    expect(screen.getByRole('listbox', { name: 'People' })).not.toHaveAttribute('tabindex')
    const search = screen.getByRole('combobox', { name: 'Search people' })
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(search).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Alice' }).id,
    )
  })
})

describe('Filter tokens', () => {
  for (const token of Object.keys(FILTER_COLOURS)) {
    it(`${token} exists, with a --color-* utility`, () => {
      expect(tokens).toContain(`--${token}:`)
      expect(globals).toContain(`--color-${token}:`)
    })
  }
})
