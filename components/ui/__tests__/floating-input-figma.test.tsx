import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  FloatingHeader,
  FloatingInput,
  FloatingInputSection,
  FloatingSubHeader,
} from '../floating-input/floating-input'
import { FloatingInputSearch, searchSpec } from '../floating-input/floating-input-search'
import {
  FLOATING_CARET,
  FLOATING_COLOURS,
  FLOATING_HEADER,
  FLOATING_PANEL,
  FLOATING_PANEL_SEARCH,
  FLOATING_SEARCH_FIGMA_NAMES,
  FLOATING_SEARCH_LAYOUT,
  FLOATING_SEARCH_STATES,
  FLOATING_SEARCH_STATES_HOVER_BORDER,
  FLOATING_SUB_HEADER,
  type FloatingSearchSize,
  type FloatingSearchState,
} from '../floating-input/floating-input.figma'
import { ListItemDefault } from '../list'

const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const primitives = readFileSync(join(process.cwd(), 'styles/design-system/primitives.css'), 'utf8')
const shadows = readFileSync(join(process.cwd(), 'styles/design-system/shadows.css'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

const STATES = Object.keys(FLOATING_SEARCH_FIGMA_NAMES) as FloatingSearchState[]
const SIZES: FloatingSearchSize[] = ['medium', 'small']
const LINE = (token: string) => `shadow-[inset_0_-1px_0_var(--color-${token})]`

function renderSearch(props: Partial<Parameters<typeof FloatingInputSearch>[0]> = {}) {
  const view = render(<FloatingInputSearch aria-label="Search people" {...props} />)
  const input = screen.getByRole('textbox', { name: 'Search people' })
  const row = view.container.firstElementChild as HTMLElement
  const icon = row.querySelector('[data-part="icon"]')
  return { ...view, input, row, icon }
}

describe('Floating Input Search: every Figma variant', () => {
  for (const size of SIZES)
    for (const hoverBorder of [false, true])
      for (const withButton of [false, true])
        for (const state of STATES) {
          const name = `${size} / ${FLOATING_SEARCH_FIGMA_NAMES[state]} / button ${withButton} / hover border ${hoverBorder}`
          it(name, () => {
            const { row, input, icon } = renderSearch({
              size,
              hoverBorder,
              state,
              defaultValue:
                state === 'filled' || state === 'error' || state === 'focus' ? 'Alice' : undefined,
              chips: state === 'filledChip' ? <span>Tag</span> : undefined,
              button: withButton ? <button type="button">Go</button> : undefined,
            })
            const spec = searchSpec(state, size, hoverBorder, withButton)
            expect(row.dataset.state).toBe(state)
            // Height and side padding.
            expect(classes(row)).toContain(size === 'small' ? 'h-[24px]' : 'h-[32px]')
            expect(classes(row)).toContain(size === 'small' ? 'px-[4px]' : 'px-[8px]')
            expect(classes(row)).toContain('gap-[2px]')
            // The bottom line, or none for Figma's "non".
            expect(classes(row)).toContain(spec.border ? LINE(spec.border) : 'shadow-none')
            // A pinned state never shows hover classes.
            expect(classes(row).some((c) => c.startsWith('hover:'))).toBe(false)
            expect(classes(icon)).toContain(`text-${spec.icon}`)
            expect(classes(input)).toContain(`placeholder:text-${spec.text}`)
            expect(classes(input)).toContain(
              spec.text === 'text-error' ? 'text-text-error' : 'text-text-primary',
            )
            expect(classes(input)).toContain(size === 'small' ? 'text-body-s' : 'text-body-m')
            // Figma's caret and selection are drawn for pinned states.
            expect(row.querySelector('[data-part="caret"]') !== null).toBe(spec.caret)
            expect(row.querySelector('[data-part="selection"]') !== null).toBe(state === 'focus')
            expect(row.querySelector('[data-part="chips"]') !== null).toBe(state === 'filledChip')
            expect(input).toHaveAttribute('readonly')
            expect(input).toHaveAttribute('tabindex', '-1')
          })
        }

  it('copies the two odd cells', () => {
    expect(searchSpec('clicked', 'small', true, false).icon).toBe('text-secondary')
    expect(searchSpec('clicked', 'medium', true, false).icon).toBe('text-tertiary')
    expect(searchSpec('clicked', 'small', false, true).text).toBe('text-primary')
    expect(searchSpec('clicked', 'small', false, false).text).toBe('text-tertiary')
    expect(searchSpec('clicked', 'medium', false, true).text).toBe('text-tertiary')
  })

  it('hover border is "non" at rest and when filled, and shows on hover, click and focus', () => {
    expect(FLOATING_SEARCH_STATES_HOVER_BORDER.rest.border).toBeNull()
    expect(FLOATING_SEARCH_STATES_HOVER_BORDER.filled.border).toBeNull()
    expect(FLOATING_SEARCH_STATES_HOVER_BORDER.hover.border).toBe('border-transparent-light')
    expect(FLOATING_SEARCH_STATES_HOVER_BORDER.clicked.border).toBe('border-transparent-medium')
    expect(FLOATING_SEARCH_STATES.rest.border).toBe('border-transparent-light')
  })

  it('draws the prefix icon at 14px, and hides it with prefixIcon={false}', () => {
    const { icon, unmount } = renderSearch()
    expect(icon?.querySelector('span')).toHaveStyle({ width: '14px', height: '14px' })
    unmount()
    expect(renderSearch({ prefixIcon: false }).icon).toBeNull()
  })

  it('draws the pinned caret 1.5 × 16 in blue/9, 2px in', () => {
    const { row } = renderSearch({ state: 'clicked' })
    expect(classes(row.querySelector('[data-part="caret"]'))).toEqual(
      expect.arrayContaining([
        'left-[2px]',
        'h-[16px]',
        `w-[${FLOATING_CARET.codeWidth}px]`,
        'rounded-full',
        'bg-[var(--color-blue-9)]',
      ]),
    )
    expect(FLOATING_CARET.colour).toBe('color-blue-9')
  })

  it('hides the pinned caret with caret={false}', () => {
    const { row } = renderSearch({ state: 'rest', caret: false })
    expect(row.querySelector('[data-part="caret"]')).toBeNull()
  })
})

describe('Floating Input Search: live states', () => {
  it('rest adds Figma Hover on mouse over: line, icon and placeholder', () => {
    const { row, input, icon } = renderSearch()
    expect(row.dataset.state).toBe('rest')
    expect(classes(row)).toContain(`hover:${LINE('border-transparent-light')}`)
    expect(classes(icon)).toEqual(
      expect.arrayContaining(['text-text-light', 'group-hover:text-text-secondary']),
    )
    expect(classes(input)).toEqual(
      expect.arrayContaining([
        'placeholder:text-text-tertiary',
        'group-hover:placeholder:text-text-primary',
      ]),
    )
  })

  it('with hover border, hover shows the line and keeps the placeholder grey', () => {
    const { row, input, icon } = renderSearch({ hoverBorder: true })
    expect(classes(row)).toEqual(
      expect.arrayContaining(['shadow-none', `hover:${LINE('border-transparent-light')}`]),
    )
    expect(classes(icon)).toContain('group-hover:text-text-tertiary')
    expect(classes(input)).toContain('group-hover:placeholder:text-text-tertiary')
  })

  it('focus is Clicked, typing keeps it, blur with text is Filled', () => {
    const { row, input } = renderSearch()
    act(() => input.focus())
    expect(row.dataset.state).toBe('clicked')
    expect(classes(row)).toContain(LINE('border-transparent-medium'))
    expect(classes(row).some((c) => c.startsWith('hover:'))).toBe(false)
    fireEvent.change(input, { target: { value: 'Ali' } })
    expect(row.dataset.state).toBe('clicked')
    act(() => input.blur())
    expect(row.dataset.state).toBe('filled')
    expect(classes(row)).toContain(LINE('border-transparent-light'))
    fireEvent.change(input, { target: { value: '' } })
    expect(row.dataset.state).toBe('rest')
  })

  it('follows a controlled value', () => {
    const { row, rerender } = renderSearch({ value: '', onChange: () => {} })
    expect(row.dataset.state).toBe('rest')
    rerender(<FloatingInputSearch aria-label="Search people" value="Maya" onChange={() => {}} />)
    expect(row.dataset.state).toBe('filled')
  })

  it('invalid is Error whatever else is true', () => {
    const { row, input } = renderSearch({ invalid: true, defaultValue: 'x' })
    act(() => input.focus())
    expect(row.dataset.state).toBe('error')
    expect(classes(row)).toContain(LINE('border-input-error'))
    expect(classes(input)).toEqual(
      expect.arrayContaining(['text-text-error', 'placeholder:text-text-error']),
    )
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('chips are Filled-Chip, with no placeholder', () => {
    const { row, input } = renderSearch({ chips: <span>Tag</span> })
    expect(row.dataset.state).toBe('filledChip')
    expect(input).not.toHaveAttribute('placeholder')
  })

  it("hides the browser caret and draws its own, 1.5px wide in Figma's blue", () => {
    const { row, input } = renderSearch()
    expect(classes(input)).toEqual(
      expect.arrayContaining([
        'caret-transparent',
        'selection:bg-bg-transparent-blue-accent-medium',
      ]),
    )
    const caret = row.querySelector('[data-part="caret"]')
    expect(caret).toHaveAttribute('aria-hidden', 'true')
    expect(classes(caret)).toEqual(
      expect.arrayContaining([
        'h-[16px]',
        `w-[${FLOATING_CARET.codeWidth}px]`,
        'rounded-full',
        'bg-[var(--color-blue-9)]',
        'pointer-events-none',
      ]),
    )
    expect(FLOATING_CARET.codeWidth).toBeGreaterThan(FLOATING_CARET.width)
    expect(input).not.toHaveAttribute('readonly')
  })

  it('moves the drawn caret back when the code clears the text', async () => {
    const { container, rerender } = render(
      <FloatingInputSearch aria-label="Search" value="Referral" onChange={() => {}} />,
    )
    const field = container.querySelector('input')!
    const caret = container.querySelector<HTMLElement>('[data-part="caret"]')!
    const before = caret.nextElementSibling
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    field.focus()
    await frame()
    await frame()
    expect(before).toHaveTextContent('Referral')
    rerender(<FloatingInputSearch aria-label="Search" value="" onChange={() => {}} />)
    await frame()
    await frame()
    expect(before).toBeEmptyDOMElement()
  })

  it('shows the drawn caret only while the field has focus and nothing is selected', async () => {
    const { row, input } = renderSearch({ defaultValue: 'Alice' })
    const caret = row.querySelector<HTMLElement>('[data-part="caret"]')
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    expect(caret?.style.opacity).toBe('0')
    act(() => input.focus())
    ;(input as HTMLInputElement).setSelectionRange(2, 2)
    fireEvent.keyUp(input)
    await act(frame)
    expect(caret?.style.opacity).toBe('1')
    expect(caret?.style.transform).toMatch(/^translateX\(/)
    ;(input as HTMLInputElement).setSelectionRange(0, 3)
    fireEvent.select(input)
    await act(frame)
    expect(caret?.style.opacity).toBe('0')
    act(() => input.blur())
    await act(frame)
    expect(caret?.style.opacity).toBe('0')
  })

  it('caret={false} draws no caret', () => {
    const { row, input } = renderSearch({ caret: false })
    expect(classes(input)).toContain('caret-transparent')
    expect(row.querySelector('[data-part="caret"]')).toBeNull()
  })

  it('calls the given focus, blur and change handlers', () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const onChange = vi.fn()
    const { input } = renderSearch({ onFocus, onBlur, onChange })
    act(() => input.focus())
    fireEvent.change(input, { target: { value: 'a' } })
    act(() => input.blur())
    expect([onFocus, onChange, onBlur].map((f) => f.mock.calls.length)).toEqual([1, 1, 1])
  })

  it('placeholder defaults to Figma\'s "Search…"', () => {
    expect(renderSearch().input).toHaveAttribute('placeholder', 'Search…')
  })
})

describe('Floating Input panel', () => {
  function renderPanel(props: Partial<Parameters<typeof FloatingInput>[0]> = {}) {
    return render(
      <FloatingInput
        listProps={{ 'aria-label': 'People' }}
        search={<FloatingInputSearch aria-label="Search people" />}
        {...props}
      >
        <FloatingInputSection title="Recent">
          <li role="option" aria-selected={false}>
            Alice
          </li>
        </FloatingInputSection>
      </FloatingInput>,
    )
  }

  it("draws Figma's panel", () => {
    const { container } = renderPanel()
    const panel = container.firstElementChild as HTMLElement
    expect(panel).toHaveStyle({ width: `${FLOATING_PANEL.width}px` })
    expect(classes(panel)).toEqual(
      expect.arrayContaining([
        'flex',
        'flex-col',
        'overflow-clip',
        'rounded-t-lg-10',
        'rounded-b-lg-12',
        'bg-bg-light',
        'px-[1px]',
        'pt-[1px]',
        'pb-[5px]',
        'shadow-slots-small',
        'outline-[0.5px]',
        '-outline-offset-[0.5px]',
        'outline-border-transparent-medium',
      ]),
    )
    expect(classes(panel).some((c) => c.startsWith('gap-'))).toBe(false)
  })

  it('stretches a Medium search to 36px inside it, as Figma does', () => {
    renderPanel()
    const row = screen.getByRole('combobox').closest('[data-state]')
    expect(classes(row)).toContain(`h-[${FLOATING_SEARCH_LAYOUT.inPanelHeight}px]`)
  })

  it('holds the search at Clicked, as Figma does, with no hover', () => {
    renderPanel()
    const row = screen.getByRole('combobox').closest('[data-state]') as HTMLElement
    expect(FLOATING_PANEL_SEARCH.state).toBe('clicked')
    expect(row.dataset.state).toBe('clicked')
    expect(classes(row)).toContain(LINE('border-transparent-medium'))
    expect(classes(row).some((c) => c.startsWith('hover:'))).toBe(false)
    act(() => screen.getByRole('combobox').blur())
    expect(row.dataset.state).toBe('clicked')
  })

  it('shows Error in the panel when the search is invalid', () => {
    renderPanel({ search: <FloatingInputSearch aria-label="Search people" invalid /> })
    expect(screen.getByRole('combobox').closest('[data-state]')).toHaveAttribute(
      'data-state',
      'error',
    )
  })

  it('focuses the search when it opens', () => {
    renderPanel()
    expect(screen.getByRole('combobox')).toHaveFocus()
  })

  it('autoFocusSearch={false} leaves focus alone', () => {
    renderPanel({ autoFocusSearch: false })
    expect(screen.getByRole('combobox')).not.toHaveFocus()
    expect(screen.getByRole('combobox').closest('[data-state]')).toHaveAttribute(
      'data-state',
      'clicked',
    )
  })

  it('keeps focus in the search when a list item is pressed, and still clicks it', () => {
    const onClick = vi.fn()
    render(
      <FloatingInput search={<FloatingInputSearch aria-label="Search people" />}>
        <FloatingInputSection title="Recent">
          <li role="option" aria-selected={false} onClick={onClick}>
            Alice
          </li>
        </FloatingInputSection>
      </FloatingInput>,
    )
    const search = screen.getByRole('combobox')
    act(() => search.blur())
    const option = screen.getByRole('option', { name: 'Alice' })
    const pressed = fireEvent.mouseDown(option)
    expect(pressed).toBe(false)
    expect(search).toHaveFocus()
    fireEvent.click(option)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('lets the search and other text fields take the mouse as usual', () => {
    const onMouseDown = vi.fn()
    render(
      <FloatingInput
        onMouseDown={onMouseDown}
        search={<FloatingInputSearch aria-label="Search people" />}
      >
        <FloatingInputSection title="Rename">
          <li>
            <input aria-label="Name" />
          </li>
        </FloatingInputSection>
      </FloatingInput>,
    )
    expect(fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Search people' }))).toBe(true)
    expect(fireEvent.mouseDown(screen.getByRole('textbox', { name: 'Name' }))).toBe(true)
    expect(onMouseDown).toHaveBeenCalledTimes(2)
  })

  it('makes the search a combobox that controls the list', () => {
    renderPanel()
    const search = screen.getByRole('combobox', { name: 'Search people' })
    const list = screen.getByRole('listbox', { name: 'People' })
    expect(search).toHaveAttribute('aria-controls', list.id)
    expect(search).toHaveAttribute('aria-expanded', 'true')
    expect(search).toHaveAttribute('aria-autocomplete', 'list')
  })

  it('keeps a Small search at 24px inside it', () => {
    renderPanel({ search: <FloatingInputSearch aria-label="Search people" size="small" /> })
    expect(classes(screen.getByRole('combobox').closest('[data-state]'))).toContain('h-[24px]')
  })

  it('holds the sections in a named listbox, each a group named by its title', () => {
    renderPanel()
    const list = screen.getByRole('listbox', { name: 'People' })
    const group = screen.getByRole('group', { name: 'Recent' })
    expect(list).toContainElement(group)
    expect(screen.getByRole('option', { name: 'Alice' })).toBeInTheDocument()
  })

  it('is relative, and a position class in className replaces that', () => {
    const panelOf = (className?: string) => {
      const { container, unmount } = renderPanel({ className })
      const list = classes(container.firstElementChild)
      unmount()
      return list
    }
    expect(panelOf()).toContain('relative')
    for (const position of ['absolute', 'fixed', 'sticky', 'static', '!absolute']) {
      const list = panelOf(`${position} top-[27px] left-0`)
      expect(list).toContain(position)
      expect(list).not.toContain('relative')
    }
    // A position at a breakpoint wins over the base by itself.
    expect(panelOf('md:absolute')).toEqual(expect.arrayContaining(['relative', 'md:absolute']))
  })

  it('takes a width', () => {
    const { container } = renderPanel({ width: 190 })
    expect(container.firstElementChild).toHaveStyle({ width: '190px' })
  })

  it("puts header, sub-header and search above the sections, in Figma's order", () => {
    const { container } = renderPanel({
      header: <FloatingHeader title="Created by" navigation="back" />,
      subHeader: <FloatingSubHeader underline>by</FloatingSubHeader>,
    })
    const panel = container.firstElementChild as HTMLElement
    const order = Array.from(panel.children).map((child) =>
      child.querySelector('[role="listbox"]')
        ? 'list'
        : child.matches('[data-state]')
          ? 'search'
          : child.textContent,
    )
    expect(order).toEqual(['Created by', 'by', 'search', 'list'])
  })

  it('scrolls past maxHeight, with the scrollbar and the bottom fade while there is more', () => {
    const { container } = renderPanel({ maxHeight: 120 })
    const list = screen.getByRole('listbox')
    expect(classes(list)).toContain('overflow-y-auto')
    // Not in Figma: scrolling past the end doesn't carry on into the page.
    expect(classes(list)).toContain('overscroll-contain')
    expect(list).toHaveStyle({ maxHeight: '120px' })
    // jsdom has no layout: fake an overflowing list scrolled to the top.
    Object.defineProperty(list, 'scrollHeight', { configurable: true, value: 300 })
    Object.defineProperty(list, 'clientHeight', { configurable: true, value: 120 })
    act(() => {
      list.dispatchEvent(new Event('scroll'))
    })
    const fade = container.querySelector('[data-slots-fade="bottom"]')
    expect(fade).not.toBeNull()
    expect(classes(fade)).toContain('opacity-100')
    expect(container.querySelector('[data-slots-fade="top"]')).toBeNull()
    Object.defineProperty(list, 'scrollTop', { configurable: true, value: 180 })
    act(() => {
      list.dispatchEvent(new Event('scroll'))
    })
    expect(classes(container.querySelector('[data-slots-fade="bottom"]'))).toContain('opacity-0')
  })

  it("fade={false} (Figma's More ?? off) keeps the scrollbar but drops the fade", () => {
    const { container } = renderPanel({ maxHeight: 120, fade: false })
    const list = screen.getByRole('listbox')
    Object.defineProperty(list, 'scrollHeight', { configurable: true, value: 300 })
    Object.defineProperty(list, 'clientHeight', { configurable: true, value: 120 })
    act(() => {
      list.dispatchEvent(new Event('scroll'))
    })
    expect(container.querySelector('[data-scrollbar]')).not.toBeNull()
    expect(container.querySelector('[data-slots-fade]')).toBeNull()
  })

  it("doesn't scroll without maxHeight", () => {
    const { container } = renderPanel()
    expect(classes(screen.getByRole('listbox'))).not.toContain('overflow-y-auto')
    expect(container.querySelector('[data-slots-fade]')).toBeNull()
  })
})

describe('Floating Input panel: keyboard (not in Figma)', () => {
  const PEOPLE = ['Alice', 'Dylan', 'Maya']

  function Picker({ onPick, disabled }: { onPick: (name: string) => void; disabled?: string }) {
    const [query, setQuery] = useState('')
    const shown = PEOPLE.filter((name) => name.toLowerCase().includes(query.toLowerCase()))
    return (
      <FloatingInput
        listProps={{ 'aria-label': 'People' }}
        search={
          <FloatingInputSearch
            aria-label="Search people"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        }
      >
        <FloatingInputSection>
          {shown.map((name) => (
            <ListItemDefault
              key={name}
              mainText={name}
              disabled={name === disabled}
              onClick={() => onPick(name)}
            />
          ))}
        </FloatingInputSection>
      </FloatingInput>
    )
  }

  const active = () =>
    screen
      .queryAllByRole('option')
      .filter((row) => row.hasAttribute('data-active'))
      .map((row) => row.textContent)

  it('moves a highlight with ↓ and ↑, wrapping round, while focus stays in the search', () => {
    render(<Picker onPick={() => {}} />)
    const search = screen.getByRole('combobox')
    expect(active()).toEqual([])
    expect(fireEvent.keyDown(search, { key: 'ArrowDown' })).toBe(false)
    expect(active()).toEqual(['Alice'])
    expect(search).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Alice' }).id,
    )
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(active()).toEqual(['Dylan'])
    fireEvent.keyDown(search, { key: 'ArrowUp' })
    fireEvent.keyDown(search, { key: 'ArrowUp' })
    expect(active()).toEqual(['Maya'])
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(active()).toEqual(['Alice'])
    expect(search).toHaveFocus()
  })

  it('↑ first goes to the last row', () => {
    render(<Picker onPick={() => {}} />)
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowUp' })
    expect(active()).toEqual(['Maya'])
  })

  it('Enter picks the highlighted row', () => {
    const onPick = vi.fn()
    render(<Picker onPick={onPick} />)
    const search = screen.getByRole('combobox')
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(fireEvent.keyDown(search, { key: 'Enter' })).toBe(false)
    expect(onPick).toHaveBeenCalledWith('Dylan')
  })

  it('with one row left, highlights it and Enter picks it', () => {
    const onPick = vi.fn()
    render(<Picker onPick={onPick} />)
    const search = screen.getByRole('combobox')
    fireEvent.change(search, { target: { value: 'may' } })
    expect(active()).toEqual(['Maya'])
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(onPick).toHaveBeenCalledWith('Maya')
  })

  it('a menu with one row opens with it at rest, and Enter still picks it', () => {
    const pick = vi.fn()
    render(
      <FloatingInput listProps={{ 'aria-label': 'Note options' }}>
        <FloatingInputSection>
          <li role="option" aria-selected={false} onClick={pick}>
            Delete
          </li>
        </FloatingInputSection>
      </FloatingInput>,
    )
    expect(screen.getByRole('option')).not.toHaveAttribute('data-active')
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Enter' })
    expect(pick).toHaveBeenCalledOnce()
  })

  it('drops that highlight when more rows come back, and Enter then does nothing', () => {
    const onPick = vi.fn()
    render(<Picker onPick={onPick} />)
    const search = screen.getByRole('combobox')
    fireEvent.change(search, { target: { value: 'may' } })
    fireEvent.change(search, { target: { value: 'a' } })
    expect(active()).toEqual([])
    expect(search).not.toHaveAttribute('aria-activedescendant')
    expect(fireEvent.keyDown(search, { key: 'Enter' })).toBe(true)
    expect(onPick).not.toHaveBeenCalled()
  })

  it('keeps a highlight made with the keys while its row is still shown', () => {
    render(<Picker onPick={() => {}} />)
    const search = screen.getByRole('combobox')
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    fireEvent.change(search, { target: { value: 'a' } })
    expect(active()).toEqual(['Alice'])
    fireEvent.change(search, { target: { value: 'dy' } })
    expect(active()).toEqual(['Dylan'])
  })

  it('skips disabled rows', () => {
    render(<Picker onPick={() => {}} disabled="Dylan" />)
    const search = screen.getByRole('combobox')
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(active()).toEqual(['Maya'])
  })

  it('hands the highlight to the pointer, and the keys carry on from the pointed row', () => {
    render(<Picker onPick={() => {}} />)
    const search = screen.getByRole('combobox')
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    fireEvent.pointerMove(screen.getByRole('option', { name: 'Dylan' }))
    expect(active()).toEqual([])
    expect(screen.getByRole('listbox')).not.toHaveAttribute('data-keyboard')
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    expect(active()).toEqual(['Maya'])
    expect(screen.getByRole('listbox')).toHaveAttribute('data-keyboard')
  })

  it("leaves other text fields' arrow keys alone", () => {
    render(
      <FloatingInput search={<FloatingInputSearch aria-label="Search people" />}>
        <FloatingInputSection>
          <ListItemDefault mainText="Alice" />
          <li>
            <input aria-label="Name" />
          </li>
        </FloatingInputSection>
      </FloatingInput>,
    )
    expect(
      fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'ArrowDown' }),
    ).toBe(true)
  })

  it("gives the highlighted row Figma's hover look, at once", () => {
    render(<Picker onPick={() => {}} />)
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
    const row = screen.getByRole('option', { name: 'Alice' })
    expect(classes(row)).toEqual(
      expect.arrayContaining([
        'hover:bg-bg-transparent-light',
        'data-active:bg-bg-transparent-light',
        'in-data-keyboard:duration-0',
      ]),
    )
  })

  it('without a search, the list takes focus and the keys: ↑ ↓ wrap, Enter and Space pick', () => {
    const picked: string[] = []
    render(
      <FloatingInput autoFocusSearch={false} listProps={{ 'aria-label': 'Conditions' }}>
        <FloatingInputSection>
          {['Is', 'Is not', 'And'].map((label) => (
            <ListItemDefault key={label} mainText={label} onClick={() => picked.push(label)} />
          ))}
        </FloatingInputSection>
      </FloatingInput>,
    )
    const list = screen.getByRole('listbox', { name: 'Conditions' })
    expect(list).toHaveAttribute('tabindex', '0')
    expect(classes(list)).toContain('outline-none')
    fireEvent.keyDown(list, { key: 'ArrowUp' })
    expect(list).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'And' }).id,
    )
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'Enter' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: ' ' })
    expect(picked).toEqual(['Is', 'Is not'])
  })

  describe('typing in a list without a search', () => {
    function open(onKeyDownBehind = vi.fn()) {
      const picked: string[] = []
      render(
        <FloatingInput listProps={{ 'aria-label': 'Type' }} maxHeight={100}>
          <FloatingInputSection>
            {['Short text', 'Number', 'Single choice', 'Multiple choice', 'Section'].map(
              (label) => (
                <ListItemDefault key={label} mainText={label} onClick={() => picked.push(label)} />
              ),
            )}
          </FloatingInputSection>
        </FloatingInput>,
      )
      document.addEventListener('keydown', onKeyDownBehind)
      const list = screen.getByRole('listbox', { name: 'Type' })
      return { picked, list, press: (key: string) => fireEvent.keyDown(list, { key }) }
    }
    beforeEach(() => void vi.useFakeTimers())
    afterEach(() => void vi.useRealTimers())

    it.each(['m', 'M'])('%s goes to the row that starts with it, and Enter picks it', (key) => {
      const { picked, press, list } = open()
      press(key)
      expect(active()).toEqual(['Multiple choice'])
      expect(list).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('option', { name: 'Multiple choice' }).id,
      )
      press('Enter')
      expect(picked).toEqual(['Multiple choice'])
    })

    it('the same letter again goes to the next match, and round; two letters narrow it', () => {
      const { press } = open()
      const seen = ['s', 's', 's', 's'].map((key) => {
        press(key)
        return active()[0]
      })
      expect(seen).toEqual(['Short text', 'Single choice', 'Section', 'Short text'])
      vi.advanceTimersByTime(1100)
      press('s')
      press('e')
      expect(active()).toEqual(['Section'])
    })

    it('scrolls the list to show the row clear of the bottom fade', () => {
      const { press, list } = open()
      const rect = (top: number, bottom: number) => ({ top, bottom }) as DOMRect
      list.getBoundingClientRect = () => rect(0, 100)
      screen.getByRole('option', { name: 'Multiple choice' }).getBoundingClientRect = () =>
        rect(102, 134)
      press('m')
      expect(list.scrollTop).toBe(134 - (100 - 23))
    })

    it('a letter no row starts with changes nothing, and never reaches the page behind', () => {
      const behind = vi.fn((event: KeyboardEvent) => event.defaultPrevented)
      const { press } = open(behind)
      press('m')
      press('j')
      expect(active()).toEqual(['Multiple choice'])
      expect(behind.mock.results.map((result) => result.value)).toEqual([true, true])
      document.removeEventListener('keydown', behind)
    })

    it('leaves shortcuts alone', () => {
      const { list } = open()
      expect(fireEvent.keyDown(list, { key: 'm', metaKey: true })).toBe(true)
      expect(active()).toEqual([])
    })

    it('Space picks the row, even straight after a letter', () => {
      const { picked, press } = open()
      press('m')
      press(' ')
      expect(picked).toEqual(['Multiple choice'])
    })
  })
})

describe('Floating Input Section', () => {
  it('without border: 4px on top, a Small title, items 4px in with a 2px gap', () => {
    render(
      <FloatingInputSection title="Menu section Title">
        <li role="option" aria-selected={false}>
          One
        </li>
      </FloatingInputSection>,
    )
    const group = screen.getByRole('group', { name: 'Menu section Title' })
    expect(classes(group)).toContain('pt-[4px]')
    expect(classes(group)).not.toContain('border-b')
    expect(classes(group)).not.toContain('pb-[4px]')
    expect(classes(group.firstElementChild)).toContain('h-[21px]')
    expect(classes(group.querySelector('ul'))).toEqual(
      expect.arrayContaining(['flex-col', 'gap-[2px]', 'px-[4px]']),
    )
  })

  it('with border: a line under it, 4px above it (not in Figma) and a Medium title', () => {
    render(
      <FloatingInputSection title="Menu section Title" border>
        <li role="option" aria-selected={false}>
          One
        </li>
      </FloatingInputSection>,
    )
    const group = screen.getByRole('group', { name: 'Menu section Title' })
    expect(classes(group)).toEqual(
      expect.arrayContaining(['border-b', 'border-border-transparent-light', 'pb-[4px]']),
    )
    expect(classes(group.firstElementChild)).toContain('h-[27px]')
  })

  it('without a title, there is no title row', () => {
    render(
      <FloatingInputSection>
        <li role="option" aria-selected={false}>
          One
        </li>
      </FloatingInputSection>,
    )
    const group = screen.getByRole('group')
    expect(group.firstElementChild?.tagName).toBe('UL')
  })
})

describe('Floating Sub-Header: every Figma variant', () => {
  const heights: Record<string, number> = {
    'small-false-false': 21,
    'small-true-false': 24,
    'medium-false-false': 27,
    'medium-true-false': 30,
    'small-false-true': 22,
    'small-true-true': 25,
    'medium-false-true': 28,
    'medium-true-true': 31,
  }
  for (const [key, height] of Object.entries(heights)) {
    const [size, icon, underline] = key.split('-') as ['small' | 'medium', string, string]
    it(`${size}, icon ${icon}, underline ${underline}: ${height}px`, () => {
      const { container } = render(
        <FloatingSubHeader size={size} icon={icon === 'true'} underline={underline === 'true'}>
          Menu section Title
        </FloatingSubHeader>,
      )
      const row = container.firstElementChild as HTMLElement
      expect(classes(row)).toEqual(
        expect.arrayContaining([
          `h-[${height}px]`,
          'pr-[8px]',
          'pl-[10px]',
          'gap-[10px]',
          'items-center',
        ]),
      )
      expect(classes(row).includes('border-b')).toBe(underline === 'true')
      expect(classes(row.querySelector('span'))).toEqual(
        expect.arrayContaining([
          'text-caption-s',
          'font-medium',
          'text-text-tertiary',
          'text-trim-cap',
          'truncate-cap',
        ]),
      )
      const iconPart = row.querySelector('[data-part="icon"]')
      expect(iconPart !== null).toBe(icon === 'true')
      if (iconPart) {
        expect(classes(iconPart)).toContain('text-text-light')
        expect(iconPart.firstElementChild).toHaveStyle({
          width: `${FLOATING_SUB_HEADER.icon.size}px`,
          maskImage: `url(/dashboard/icons/${FLOATING_SUB_HEADER.icon.name}.svg)`,
        })
      }
    })
  }
})

describe('Floating Header: every Figma variant', () => {
  for (const size of ['large', 'small'] as const)
    for (const navigation of ['none', 'back', 'close'] as const) {
      it(`${size}, ${navigation}`, () => {
        const onNavigate = vi.fn()
        const { container } = render(
          <FloatingHeader
            title="Menu section Title"
            size={size}
            navigation={navigation}
            onNavigate={onNavigate}
          />,
        )
        const row = container.firstElementChild as HTMLElement
        const spec = FLOATING_HEADER[size]
        expect(classes(row)).toEqual(
          expect.arrayContaining([
            `min-h-[${spec.minHeight}px]`,
            'border-b',
            'border-border-transparent-light',
          ]),
        )
        const [top, right, bottom, left] = spec.padding[navigation === 'none' ? 'none' : 'nav']
        const pad =
          top === right && right === bottom && bottom === left
            ? [`p-[${top}px]`]
            : [`py-[${top}px]`, `pr-[${right}px]`, `pl-[${left}px]`]
        expect(classes(row)).toEqual(expect.arrayContaining(pad))
        expect(classes(row)).toContain(
          `gap-[${spec.gap[navigation === 'none' ? 'none' : 'nav']}px]`,
        )
        const title = screen.getByText('Menu section Title')
        expect(classes(title)).toEqual(
          expect.arrayContaining([
            size === 'large' ? 'text-body-s' : 'text-body-xs',
            `text-${spec.title.colour}`,
            'font-medium',
            'truncate-cap',
            'text-trim-cap',
          ]),
        )
        const button = screen.queryByRole('button')
        if (navigation === 'none') {
          expect(button).toBeNull()
          return
        }
        expect(button).toHaveAccessibleName(navigation === 'back' ? 'Back' : 'Close')
        const icon = button?.querySelector('[aria-hidden="true"]')
        const name = navigation === 'back' ? 'chevron-left' : 'x-mark'
        expect(icon).toHaveStyle({
          maskImage: `url(/dashboard/icons/${name}-${spec.navIcon}.svg)`,
        })
        fireEvent.click(button as HTMLElement)
        expect(onNavigate).toHaveBeenCalledOnce()
      })
    }

  it('shows an icon before the title and a button after it', () => {
    render(
      <FloatingHeader
        title="Owner"
        icon={<span data-testid="icon" />}
        action={<button type="button">More</button>}
      />,
    )
    const icon = screen.getByTestId('icon').parentElement
    expect(classes(icon)).toContain('size-[16px]')
    const title = screen.getByText('Owner')
    expect(icon?.compareDocumentPosition(title)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(title.compareDocumentPosition(screen.getByRole('button', { name: 'More' }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })
})

describe('floating input tokens exist', () => {
  it('every colour the spec names is a token or primitive, and the shadow matches Figma', () => {
    for (const name of Object.keys(FLOATING_COLOURS)) {
      const file = name.startsWith('color-') ? primitives : tokens
      expect(file).toContain(`--${name}:`)
    }
    expect(primitives).toContain('--color-blue-9: #849dff')
    expect(shadows).toContain('--shadow-slots-small: 0 2px 4px #00000014, 0 0 4px #00000005')
  })
})
