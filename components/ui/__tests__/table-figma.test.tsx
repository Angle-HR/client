import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import {
  Table,
  TableActionCell,
  TableCell,
  TableColumnLabels,
  TableGroupHeader,
  TableLeadCell,
  TableMoreButton,
  TableRow,
  TableTitle,
} from '../table'
import {
  TABLE_COLOURS,
  TABLE_COLUMN_LABEL,
  TABLE_COLUMNS,
  TABLE_END,
  TABLE_GROUP_HEADER,
  TABLE_GROUP_TYPES,
  TABLE_ROW,
  TABLE_ROW_SHORT,
  type TableGroupType,
} from '../table/table.figma'

const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const primitives = readFileSync(join(process.cwd(), 'styles/design-system/primitives.css'), 'utf8')
const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
const maskOf = (el: Element) => (el as HTMLElement).style.maskImage.replace(/"/g, '')
const TYPES = Object.keys(TABLE_GROUP_TYPES) as TableGroupType[]

/** A token's hex in light or dark, through tokens.css to primitives.css. */
function resolve(token: string, mode: 'light' | 'dark'): string {
  const light = tokens.slice(0, tokens.indexOf('@media (prefers-color-scheme: dark)'))
  const dark = tokens.slice(tokens.indexOf(':root[data-theme="dark"]'))
  const block = mode === 'light' ? light : dark
  const primitive = block.match(new RegExp(`--${token}: var\\(--(color-[\\w-]+)\\);`))?.[1]
  if (!primitive) throw new Error(`--${token} not found in ${mode}`)
  const value = primitives.match(new RegExp(`--${primitive}: (#[0-9a-f]{6,8});`))?.[1]
  if (!value) throw new Error(`--${primitive} has no hex`)
  return value
}

/** The header's parts: the sticky row, the surface with the wash, and the toggle. */
function header(container: HTMLElement) {
  const row = container.querySelector('[role="row"]') as HTMLElement
  const surface = row.firstElementChild as HTMLElement
  const toggle = surface.querySelector('button') as HTMLButtonElement
  const [chevron, label] = Array.from(toggle.children) as [HTMLElement, HTMLElement]
  const [statusIcon, textWrap] = Array.from(label.children) as [HTMLElement, HTMLElement]
  const [text, count] = Array.from(textWrap.children) as [HTMLElement, HTMLElement | undefined]
  return { row, surface, toggle, chevron, label, statusIcon, textWrap, text, count }
}

describe('Table/Job-Title: every List variant', () => {
  for (const type of TYPES) {
    for (const collapsed of [false, true]) {
      const spec = TABLE_GROUP_TYPES[type]
      it(`${spec.figma}, Closed ? = ${collapsed ? 'Yes' : 'No'}, Rest and Hover`, () => {
        const { container } = render(
          <TableGroupHeader type={type} count={32} collapsed={collapsed} onToggle={() => {}} />,
        )
        const h = header(container)
        // Figma: the wash sits over bg/secondary.
        expect(classes(h.row)).toContain(`bg-${TABLE_GROUP_HEADER.background}`)
        const c = classes(h.surface)
        expect(c).toContain(`h-[${TABLE_GROUP_HEADER.height}px]`)
        expect(c).toContain(`px-[${TABLE_GROUP_HEADER.paddingX}px]`)
        expect(c).toContain(`gap-[${TABLE_GROUP_HEADER.gap}px]`)
        const rest = collapsed ? spec.fill.collapsedRest : spec.fill.rest
        const hover = collapsed ? spec.fill.collapsedHover : spec.fill.hover
        expect(c).toContain(`bg-${rest}`)
        expect(c).toContain(`hover:bg-${hover}`)
        expect(c.filter((x) => /^bg-/.test(x))).toEqual([`bg-${rest}`])
        expect(c.filter((x) => /^hover:bg-/.test(x))).toEqual([`hover:bg-${hover}`])
        // A 1px bottom stroke on hover only, a shade darker when collapsed.
        const hairline = collapsed
          ? TABLE_GROUP_HEADER.hairline.collapsedHover
          : TABLE_GROUP_HEADER.hairline.hover
        expect(c).toContain(`hover:shadow-[inset_0_-1px_0_var(--color-${hairline})]`)
        expect(c.filter((x) => /^(hover:)?shadow/.test(x))).toHaveLength(1)
        // Motion: hover in and out 50ms, ease in.
        expect(c).toContain(`duration-[${TABLE_GROUP_HEADER.motion.hover.duration}ms]`)
        expect(c).toContain('ease-figma-in')
        // The toggle: 2px each side, 8px to the label.
        const t = classes(h.toggle)
        expect(t).toContain(`gap-[${TABLE_GROUP_HEADER.toggle.gap}px]`)
        expect(t).toContain(`px-[${TABLE_GROUP_HEADER.toggle.paddingX}px]`)
        expect(t.some((x) => /^(ring|outline)/.test(x))).toBe(false)
        expect(h.toggle).toHaveAttribute('aria-expanded', String(!collapsed))
        const chev = TABLE_GROUP_HEADER.toggle.chevron
        expect(maskOf(h.chevron)).toBe(
          `url(/dashboard/icons/${collapsed ? chev.collapsed : chev.open}.svg)`,
        )
        expect(h.chevron.style.width).toBe(`${chev.size}px`)
        expect(classes(h.chevron)).toContain(`text-${chev.token}`)
        // The label: 14px status icon, 2px, the name.
        expect(classes(h.label)).toContain(`gap-[${TABLE_GROUP_HEADER.label.gap}px]`)
        expect(maskOf(h.statusIcon)).toBe(`url(/dashboard/icons/${spec.icon}.svg)`)
        expect(h.statusIcon.style.width).toBe(`${TABLE_GROUP_HEADER.label.icon}px`)
        expect(classes(h.statusIcon)).toContain(`text-${spec.iconToken}`)
        expect(h.text).toHaveTextContent(spec.label)
        const tx = classes(h.text)
        for (const cls of [
          'text-trim-cap',
          'text-body-xs',
          'font-medium',
          `text-${TABLE_GROUP_HEADER.label.token}`,
        ]) {
          expect(tx).toContain(cls)
        }
        // The count shows only while collapsed: "·", 3px, the number, on the baseline.
        expect(classes(h.textWrap)).toContain('items-baseline')
        expect(classes(h.textWrap)).toContain(`gap-[${TABLE_GROUP_HEADER.count.gap}px]`)
        if (collapsed) {
          expect(h.count).toBeDefined()
          expect(h.count).toHaveTextContent('·32')
          const n = classes(h.count!)
          for (const cls of [
            'text-caption-s',
            'font-regular',
            `text-${TABLE_GROUP_HEADER.count.token}`,
            `gap-[${TABLE_GROUP_HEADER.count.gap}px]`,
          ]) {
            expect(n).toContain(cls)
          }
        } else {
          expect(h.count).toBeUndefined()
        }
      })
    }
  }

  it('"Show number" off hides the count when collapsed', () => {
    const { container } = render(
      <TableGroupHeader type="open" count={32} showCount={false} collapsed onToggle={() => {}} />,
    )
    expect(header(container).count).toBeUndefined()
  })

  it('the click that toggles the group takes 20ms (ease out) until the pointer leaves', () => {
    const onToggle = vi.fn()
    const { container } = render(
      <TableGroupHeader type="open" count={3} collapsed={false} onToggle={onToggle} />,
    )
    const h = header(container)
    fireEvent.click(h.toggle)
    expect(onToggle).toHaveBeenCalledOnce()
    const after = classes(header(container).surface)
    expect(after).toContain(`duration-[${TABLE_GROUP_HEADER.motion.toggle.duration}ms]`)
    expect(after).toContain('ease-figma-out')
    expect(after).not.toContain('duration-[50ms]')
    fireEvent.pointerLeave(header(container).surface)
    expect(classes(header(container).surface)).toContain('duration-[50ms]')
  })
})

describe('Show-title-items: the column labels', () => {
  for (const set of ['jobs', 'templates'] as const) {
    it(`${set}: every label at its Figma width`, () => {
      render(<TableColumnLabels columns={TABLE_COLUMNS[set]} />)
      const labels = screen.getAllByRole('columnheader')
      expect(labels).toHaveLength(TABLE_COLUMNS[set].length)
      TABLE_COLUMNS[set].forEach((column, index) => {
        const box = labels[index]!
        expect(box).toHaveTextContent(column.label)
        expect(box.style.width).toBe(`${column.width}px`)
        expect(classes(box)).toContain(`px-[${TABLE_COLUMN_LABEL.paddingX}px]`)
        const text = box.firstElementChild!
        for (const cls of ['text-trim-cap', 'text-body-xs', 'font-medium', 'text-text-secondary']) {
          expect(classes(text)).toContain(cls)
        }
      })
    })
  }

  it('ends in the 32px action box', () => {
    const { container } = render(<TableColumnLabels columns={TABLE_COLUMNS.jobs} />)
    const last = container.firstElementChild!.lastElementChild!
    expect(classes(last)).toContain(`w-[${TABLE_COLUMNS.action}px]`)
  })
})

describe('Table/Jobs-Item: List and short layouts', () => {
  for (const selected of [false, true]) {
    it(`List, Selected = ${selected ? 'yes' : 'no'}, Rest and Hover`, () => {
      render(
        <TableRow selected={selected}>
          <TableLeadCell control={<input type="checkbox" />} selected={selected}>
            <TableTitle>UX Researcher</TableTitle>
          </TableLeadCell>
        </TableRow>,
      )
      const row = screen.getByRole('row')
      expect(row).toHaveAttribute('aria-selected', String(selected))
      const c = classes(row)
      expect(c).toContain(`h-[${TABLE_ROW.height}px]`)
      expect(c).toContain(`px-[${TABLE_ROW.paddingX}px]`)
      expect(c).toContain(`gap-[${TABLE_ROW.gap}px]`)
      if (selected) {
        expect(c).toContain(`bg-${TABLE_ROW.fill.selected}`)
        // Selected and hovered stacks the hover fill over the blue one.
        expect(c).toContain(
          `hover:bg-[image:linear-gradient(var(--color-${TABLE_ROW.fill.hover}),var(--color-${TABLE_ROW.fill.hover}))]`,
        )
      } else {
        expect(c.filter((x) => /^bg-/.test(x))).toEqual([])
        expect(c).toContain(`hover:bg-${TABLE_ROW.fill.hover}`)
      }
      // Motion: in 20ms ease in, out 50ms ease out.
      expect(c).toContain(`duration-[${TABLE_ROW.motion.unhover.duration}ms]`)
      expect(c).toContain('ease-figma-out')
      expect(c).toContain(`hover:duration-[${TABLE_ROW.motion.hover.duration}ms]`)
      expect(c).toContain('hover:ease-figma-in')
      expect(c.some((x) => /^(ring|outline|border|rounded)/.test(x))).toBe(false)
      // The checkbox: hidden until hover, focus within or selected.
      const control = screen.getByRole('checkbox').parentElement!
      const k = classes(control)
      if (selected) {
        expect(k).toContain('opacity-100')
        expect(k).not.toContain('opacity-0')
      } else {
        expect(k).toContain('opacity-0')
        expect(k).toContain('group-hover/table-row:opacity-100')
        expect(k).toContain('has-focus-visible:opacity-100')
      }
      expect(classes(control.parentElement!)).toContain(`gap-[${TABLE_ROW.lead.gap}px]`)
    })
  }

  it('the checkbox takes clicks from the row edge to the title, the full row (not in Figma)', () => {
    for (const [layout, spec] of [
      ['list', TABLE_ROW],
      ['short', TABLE_ROW_SHORT],
    ] as const) {
      const onChange = vi.fn()
      const { unmount } = render(
        <TableRow layout={layout}>
          <TableLeadCell
            control={
              <label>
                <input type="checkbox" aria-label="Pick" onChange={onChange} />
              </label>
            }
          >
            <TableTitle>UX Researcher</TableTitle>
          </TableLeadCell>
        </TableRow>,
      )
      // The row says how far its edge is, for the label's ::before to reach.
      expect(classes(screen.getByRole('row'))).toContain(`[--table-row-pad:${spec.paddingX}px]`)
      const k = classes(screen.getByRole('checkbox').closest('label')!.parentElement!)
      expect(k).toEqual(
        expect.arrayContaining([
          '[&_label]:before:absolute',
          "[&_label]:before:content-['']",
          '[&_label]:before:left-[calc(var(--table-row-pad,0px)*-1)]',
          `[&_label]:before:-right-[${spec.lead.gap}px]`,
          `[&_label]:before:h-[${spec.height}px]`,
          `[&_label]:before:top-[calc(50%-${spec.height / 2}px)]`,
        ]),
      )
      // A click on the label (which its ::before belongs to) ticks the box.
      fireEvent.click(screen.getByRole('checkbox').closest('label')!)
      expect(onChange).toHaveBeenCalledTimes(1)
      unmount()
    }
  })

  for (const selected of [false, true]) {
    it(`keeps its hover look while a menu opened from it is up (Selected = ${selected ? 'yes' : 'no'}; not in Figma)`, () => {
      render(
        <TableRow selected={selected}>
          <TableLeadCell control={<input type="checkbox" />} selected={selected}>
            <TableTitle>UX Researcher</TableTitle>
          </TableLeadCell>
          <TableActionCell>
            <TableMoreButton label="More actions" open onOpen={() => {}} />
          </TableActionCell>
        </TableRow>,
      )
      const row = screen.getByRole('row')
      // Its ··· button says the menu is open, and the row keys its fill off that.
      expect(screen.getByRole('button', { name: 'More actions' })).toHaveAttribute(
        'aria-expanded',
        'true',
      )
      expect(row.matches(':has([aria-expanded=true])')).toBe(true)
      const fill = `var(--color-${TABLE_ROW.fill.hover})`
      expect(classes(row)).toContain(
        selected
          ? `has-[[aria-expanded=true]]:bg-[image:linear-gradient(${fill},${fill})]`
          : `has-[[aria-expanded=true]]:bg-${TABLE_ROW.fill.hover}`,
      )
      // The checkbox shows too, as it does on hover.
      if (!selected) {
        const control = screen.getByRole('checkbox').parentElement!
        expect(classes(control)).toContain('group-has-[[aria-expanded=true]]/table-row:opacity-100')
      }
    })
  }

  it('short: 6px each side, 10px corners, the same fills', () => {
    render(
      <TableRow layout="short" selected>
        <span />
      </TableRow>,
    )
    const c = classes(screen.getByRole('row'))
    expect(c).toContain(`h-[${TABLE_ROW_SHORT.height}px]`)
    expect(c).toContain(`px-[${TABLE_ROW_SHORT.paddingX}px]`)
    expect(c).toContain(`rounded-lg-${TABLE_ROW_SHORT.radius}`)
    expect(c).toContain(`gap-[${TABLE_ROW_SHORT.gap}px]`)
    expect(c).toContain(`bg-${TABLE_ROW.fill.selected}`)
  })

  it('a row rendered as a button for the picker has no row semantics', () => {
    render(
      <TableRow as="button" role="radio" aria-checked layout="short">
        <span>x</span>
      </TableRow>,
    )
    const radio = screen.getByRole('radio')
    expect(radio.tagName).toBe('BUTTON')
    expect(radio).toHaveAttribute('type', 'button')
    expect(radio).not.toHaveAttribute('aria-selected')
  })

  it('the title: Body/S Medium, text/primary, 4px above and below, cut off with "…"', () => {
    render(<TableTitle onClick={() => {}}>UX Researcher</TableTitle>)
    const title = screen.getByRole('button', { name: 'UX Researcher' })
    const c = classes(title)
    for (const cls of [
      `py-[${TABLE_ROW.title.paddingY}px]`,
      'text-trim-cap',
      'truncate-cap',
      'text-body-s',
      'font-medium',
      `text-${TABLE_ROW.title.token}`,
      'flex-1',
    ]) {
      expect(c).toContain(cls)
    }
  })

  it('a text cell: 12px each side, Body/xS Medium, text/Secondary, cut off with "…"', () => {
    render(<TableCell width={130} text="CA · On-site" />)
    const cell = screen.getByRole('cell')
    expect(cell.style.width).toBe('130px')
    expect(classes(cell)).toContain(`px-[${TABLE_ROW.cell.paddingX}px]`)
    const text = cell.firstElementChild!
    for (const cls of [
      'text-trim-cap',
      'truncate-cap',
      'text-body-xs',
      'font-medium',
      `text-${TABLE_ROW.cell.token}`,
    ]) {
      expect(classes(text)).toContain(cls)
    }
  })

  it('the more button: a wrapped 12px Text button with an 11px ellipsis, in a 32px cell', () => {
    const onOpen = vi.fn()
    render(
      <TableActionCell>
        <TableMoreButton label="More actions for UX Researcher" open onOpen={onOpen} />
      </TableActionCell>,
    )
    const cell = screen.getByRole('cell')
    expect(classes(cell)).toContain(`w-[${TABLE_ROW.more.width}px]`)
    const button = screen.getByRole('button', { name: 'More actions for UX Researcher' })
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveAttribute('aria-haspopup', 'menu')
    const c = classes(button)
    expect(c).toContain('p-[6px]')
    expect(c).toContain('text-body-xs')
    // The open menu keeps the hover look (Figma more-button, clicked).
    expect(c).toContain('aria-expanded:bg-bg-transparent-light')
    const iconBox = button.firstElementChild as HTMLElement
    expect(iconBox.style.width).toBe(`${TABLE_ROW.more.iconSize}px`)
    expect(maskOf(iconBox.firstElementChild!)).toBe(
      `url(/dashboard/icons/${TABLE_ROW.more.icon}.svg)`,
    )
    fireEvent.click(button)
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('the table ends in the blank 56px row', () => {
    render(
      <Table aria-label="Jobs">
        <div />
      </Table>,
    )
    const table = screen.getByRole('table', { name: 'Jobs' })
    const end = table.lastElementChild!
    expect(classes(end)).toContain(`h-[${TABLE_END.height}px]`)
    expect(end).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('Table tokens', () => {
  const used = new Set<string>([
    ...TYPES.flatMap((type) => [
      TABLE_GROUP_TYPES[type].iconToken,
      ...Object.values(TABLE_GROUP_TYPES[type].fill),
    ]),
    TABLE_GROUP_HEADER.hairline.hover,
    TABLE_GROUP_HEADER.hairline.collapsedHover,
    TABLE_ROW.fill.hover,
    TABLE_ROW.fill.selected,
  ])

  it('every token exists in tokens.css and has a --color-* mapping', () => {
    for (const token of used) {
      expect(tokens, token).toContain(`--${token}:`)
      expect(globals, token).toContain(`--color-${token}: var(--${token});`)
    }
  })

  it('every icon file exists', () => {
    for (const type of TYPES) {
      const file = join(process.cwd(), `public/dashboard/icons/${TABLE_GROUP_TYPES[type].icon}.svg`)
      expect(existsSync(file), TABLE_GROUP_TYPES[type].icon).toBe(true)
    }
  })

  it('light and dark values match Figma', () => {
    for (const [token, [light, dark]] of Object.entries(TABLE_COLOURS)) {
      if (!token.startsWith('bg-table')) continue
      expect(resolve(token, 'light'), `${token} light`).toBe(light)
      // Figma oddity: template-pin has no usable dark value; the light one is used.
      expect(resolve(token, 'dark'), `${token} dark`).toBe(dark === 'unresolved' ? light : dark)
    }
  })
})

describe('A pinned table (not in Figma): the first column stays while the rest scrolls', () => {
  /** What the columns, their 2px gaps and the 16px sides take, beside the first two. */
  const fixedWidth = (set: 'jobs' | 'templates') => {
    const widths = TABLE_COLUMNS[set].reduce((sum, column) => sum + column.width, 0)
    return widths + TABLE_COLUMNS.action + (TABLE_COLUMNS[set].length + 2) * 2 + 32
  }

  function renderPinned(set: 'jobs' | 'templates' = 'jobs') {
    const onToggle = vi.fn()
    render(
      <div data-testid="scroller" style={{ overflowX: 'auto' }}>
        <Table aria-label="Pinned" pinned={set}>
          <TableGroupHeader pinned type="open" count={1} collapsed={false} onToggle={onToggle} />
        </Table>
      </div>,
    )
    return { onToggle, table: screen.getByRole('table'), scroller: screen.getByTestId('scroller') }
  }

  for (const set of ['jobs', 'templates'] as const) {
    it(`${set}: the least width fits a 261px title, a 200px chip and every column`, () => {
      const { table } = renderPinned(set)
      const least = fixedWidth(set) + 261 + 200
      expect(classes(table)).toContain(`min-w-[${least}px]`)
      expect(classes(table)).toContain(`max-sm:min-w-[${least - 81}px]`)
      // 50% of the row inside its sides, less this, is 261px at the least width.
      const less = (least - 32) / 2 - 261
      expect(classes(table)).toContain(`[--table-lead-width:round(down,50%_-_${less}px,1px)]`)
    })
  }

  it('is marked while columns are under the first one, for its edge line', () => {
    const { table, scroller } = renderPinned()
    expect(table).not.toHaveAttribute('data-scrolled')
    scroller.scrollLeft = 40
    fireEvent.scroll(scroller)
    expect(table).toHaveAttribute('data-scrolled')
    scroller.scrollLeft = 0
    fireEvent.scroll(scroller)
    expect(table).not.toHaveAttribute('data-scrolled')
  })

  it("stops the first column's edge at a hovered header's line, so they don't cross", () => {
    renderPinned()
    const label = screen.getByRole('button', { name: /Open jobs/ })
    expect(label).toHaveClass('after:shadow-none!')
    expect(label.lastElementChild).toHaveClass('w-px', 'group-hover/table-title:bottom-px')
    expect(label.parentElement).toHaveClass('group/table-title')
  })

  it('keeps stacked avatars under the header and the pinned column', () => {
    render(<TableCell width={100}>x</TableCell>)
    expect(screen.getByRole('cell')).toHaveClass('isolate')
  })

  it('the group label is pinned, and the rest of the header still toggles the group', () => {
    const { onToggle, table } = renderPinned()
    const toggle = within(table).getByRole('button')
    expect(toggle).toHaveClass('sticky', 'w-(--table-lead-width)')
    fireEvent.click(toggle.nextElementSibling!)
    expect(onToggle).toHaveBeenCalledOnce()
  })
})
