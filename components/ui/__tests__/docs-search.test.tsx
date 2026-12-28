import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DocsSearch, searchDocs } from '@/docs/components/docs-search'
import { DOCS_NAV } from '@/docs/nav'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

const labels = (query: string) => searchDocs(query).map((entry) => entry.label)

function pressShortcut(init: KeyboardEventInit = { metaKey: true }) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ...init }))
  })
}

function openSearch() {
  pressShortcut()
  return screen.getByRole('combobox', { name: 'Search components' })
}

const options = () => screen.getAllByRole('option')
const highlighted = () => options().find((o) => o.getAttribute('aria-selected') === 'true')

describe('docs search: matching', () => {
  it('lists every page, in sidebar order, when the field is empty', () => {
    const pages = DOCS_NAV.flatMap((group) => group.items.map((item) => item.label))
    expect(labels('')).toEqual(['Overview', 'Playground', ...pages])
  })

  it('puts names that start with the query first, then words that do, then the rest', () => {
    expect(labels('but')).toEqual([
      'Button',
      'Icon Button',
      'Text Button',
      'Flow Button',
      'Label Button',
      'Radio Button',
      // "button group" is one of its keywords.
      'Segmented control',
    ])
    expect(labels('Modal')[0]).toBe('Modal')
  })

  it('finds pages by keyword and by group', () => {
    expect(labels('dialog')).toEqual(['Modal'])
    // A whole-keyword match ranks above a keyword that only contains the query.
    expect(labels('dropdown')).toEqual(['Selection', 'Floating input', 'Editable item'])
    expect(labels('dropdown item')).toEqual(['Editable item'])
    expect(labels('switch')).toEqual(['Toggle', 'Segmented control'])
    expect(labels('surfaces')).toEqual([
      'Slots',
      'List item',
      'Table',
      'Board',
      'Selection bar',
      'Menus',
      'Permission row',
      'Event row',
      'Modal',
      'Unsaved changes',
      'Floating input',
      'Tooltip',
    ])
  })

  it('needs every word to match', () => {
    expect(labels('date picker')).toEqual(['Date input', 'Calendar'])
    expect(labels('zzz')).toEqual([])
  })
})

describe('docs search: dialog', () => {
  beforeEach(() => push.mockClear())

  it('opens on ⌘K and Ctrl+K, closes on a second press, and ignores Shift or Alt', () => {
    render(<DocsSearch />)
    pressShortcut({ metaKey: true, shiftKey: true })
    expect(screen.queryByRole('dialog')).toBeNull()
    pressShortcut({ ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'Search the docs' })).toBeInTheDocument()
    pressShortcut({ metaKey: true })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens from the header button, focuses the field, and gives focus back on Escape', () => {
    render(<DocsSearch />)
    const trigger = screen.getByRole('button', { name: 'Search components' })
    expect(trigger).toHaveAttribute('aria-keyshortcuts')
    trigger.focus()
    fireEvent.click(trigger)
    const input = screen.getByRole('combobox', { name: 'Search components' })
    expect(input).toHaveFocus()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()
  })

  it('moves the highlight with the arrows, wrapping at both ends, and points the field at it', () => {
    render(<DocsSearch />)
    const input = openSearch()
    expect(highlighted()).toBe(options()[0])
    expect(input).toHaveAttribute('aria-activedescendant', options()[0]!.id)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(highlighted()).toBe(options()[1])
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(highlighted()).toBe(options().at(-1))
    fireEvent.keyDown(input, { key: 'Home' })
    expect(highlighted()).toBe(options()[0])
    // Only the highlighted row is filled and selected.
    expect(options().filter((o) => o.getAttribute('aria-selected') === 'true')).toHaveLength(1)
    expect(highlighted()!.className).toContain('bg-bg-transparent-light')
  })

  it('goes to the highlighted page on Enter, and to a clicked one', () => {
    render(<DocsSearch />)
    const input = openSearch()
    fireEvent.change(input, { target: { value: 'skeleton' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(push).toHaveBeenCalledWith('/docs/components/skeleton')
    expect(screen.queryByRole('dialog')).toBeNull()

    openSearch()
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Tabs'))
    expect(push).toHaveBeenLastCalledWith('/docs/components/tabs')
  })

  it('shows each result with its group, and Figma\'s "No Results" row when nothing matches', () => {
    render(<DocsSearch />)
    const input = openSearch()
    fireEvent.change(input, { target: { value: 'modal' } })
    expect(options()).toHaveLength(1)
    expect(options()[0]).toHaveTextContent('ModalSurfaces')
    fireEvent.change(input, { target: { value: 'nothing here' } })
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    const empty = screen.getByRole('status')
    expect(empty).toHaveTextContent('No results')
    expect(empty.className).toContain('text-text-light')
    expect(empty.className).toContain('h-[32px]')
    // Enter with nothing to go to does nothing.
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(push).not.toHaveBeenCalled()
  })

  it("draws the field as Figma's Menu Search: 36px, a border/light line, text/light placeholder", () => {
    render(<DocsSearch />)
    const input = openSearch()
    const row = input.parentElement!
    expect(row.className).toContain('h-[37px]')
    expect(row.className).toContain('border-b')
    expect(row.className).toContain('border-border-light')
    expect(row.className).toContain('px-[8px]')
    expect(input.className).toContain('placeholder:text-text-light')
    expect(input.className).toContain('placeholder:font-medium')
    expect(input.className).toContain('text-text-primary')
  })

  it('keeps Tab in the field', () => {
    render(<DocsSearch />)
    const input = openSearch()
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    input.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })
})
