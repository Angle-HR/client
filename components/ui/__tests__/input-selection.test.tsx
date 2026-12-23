import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { InputSelection } from '../input-selection/input-selection'

// jsdom has no ResizeObserver, which the list's scroll hints rely on.
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', function ResizeObserver() {
    return { observe: () => {}, unobserve: () => {}, disconnect: () => {} }
  })
})

const options = [
  { value: 'cet', label: 'Berlin (Central European Time)', keywords: 'CET' },
  { value: 'gmt', label: 'Dublin (Greenwich Mean Time)', keywords: 'GMT' },
]

describe('InputSelection, searchable', () => {
  it('filters the options by label and by keyword', () => {
    render(<InputSelection label="Timezone" options={options} searchable />)
    const box = screen.getByRole('textbox', { name: 'Timezone' })

    fireEvent.change(box, { target: { value: 'dublin' } })
    expect(screen.getByText('Dublin (Greenwich Mean Time)')).toBeInTheDocument()
    expect(screen.queryByText('Berlin (Central European Time)')).not.toBeInTheDocument()

    fireEvent.change(box, { target: { value: 'CET' } })
    expect(screen.getByText('Berlin (Central European Time)')).toBeInTheDocument()
    expect(screen.queryByText('Dublin (Greenwich Mean Time)')).not.toBeInTheDocument()
  })

  it('picks the best match on Enter', () => {
    const onChange = vi.fn()
    render(<InputSelection label="Timezone" options={options} searchable onChange={onChange} />)
    const box = screen.getByRole('textbox', { name: 'Timezone' })

    fireEvent.change(box, { target: { value: 'gmt' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('gmt')
  })

  it('says so when nothing matches and custom values are off', () => {
    render(<InputSelection label="Timezone" options={options} searchable />)
    fireEvent.change(screen.getByRole('textbox', { name: 'Timezone' }), {
      target: { value: 'mars' },
    })
    expect(screen.getByText('No matches')).toBeInTheDocument()
  })

  it('adds typed text as a value when custom values are allowed', () => {
    const onChange = vi.fn()
    render(
      <InputSelection
        label="Skills"
        options={[{ value: 'Figma', label: 'Figma' }]}
        multiple
        searchable
        allowCustom
        value={['Figma']}
        onChange={onChange}
      />,
    )
    const box = screen.getByRole('textbox', { name: 'Skills' })

    fireEvent.change(box, { target: { value: 'Rust' } })
    expect(screen.getByText('Add “Rust”')).toBeInTheDocument()
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(['Figma', 'Rust'])
  })
})

describe('InputSelection, footer action', () => {
  it('runs the action and closes the list', () => {
    const onClick = vi.fn()
    render(
      <InputSelection
        label="Team"
        options={[{ value: 'Design', label: 'Design' }]}
        footerAction={{ label: 'Create new team', onClick }}
      />,
    )
    fireEvent.click(screen.getByRole('combobox'))
    fireEvent.click(screen.getByText('Create new team'))
    expect(onClick).toHaveBeenCalledOnce()
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('InputSelection, plain', () => {
  it('picks an option from the list and closes', () => {
    const onChange = vi.fn()
    render(
      <InputSelection
        label="Team"
        options={[
          { value: 'design', label: 'Design' },
          { value: 'sales', label: 'Sales' },
        ]}
        onChange={onChange}
      />,
    )
    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)
    fireEvent.click(screen.getByText('Sales'))

    expect(onChange).toHaveBeenCalledWith('sales')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveTextContent('Sales')
  })

  describe('keys in the open list (not in Figma)', () => {
    const OPTIONS = ['Design', 'Marketing', 'Sales', 'Support'].map((label) => ({
      value: label.toLowerCase(),
      label,
    }))
    function open(value?: string) {
      const onChange = vi.fn()
      render(
        <InputSelection label="Team" options={OPTIONS} defaultValue={value} onChange={onChange} />,
      )
      const trigger = screen.getByRole('combobox')
      fireEvent.click(trigger)
      expect(trigger).toHaveFocus()
      const lit = () =>
        screen
          .queryAllByRole('option')
          .filter((row) => row.hasAttribute('data-active'))
          .map((row) => row.textContent)
      return { onChange, trigger, lit, press: (key: string) => fireEvent.keyDown(trigger, { key }) }
    }

    it('a letter goes to the row that starts with it, and Enter picks it', () => {
      const { onChange, trigger, lit, press } = open()
      press('M')
      expect(lit()).toEqual(['Marketing'])
      expect(trigger).toHaveAttribute(
        'aria-activedescendant',
        screen.getByRole('option', { name: 'Marketing' }).id,
      )
      press('Enter')
      expect(onChange).toHaveBeenCalledWith('marketing')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(trigger).not.toHaveAttribute('aria-activedescendant')
    })

    it('↓ and ↑ start from the chosen row and wrap round', () => {
      const { lit, press } = open('sales')
      press('ArrowDown')
      expect(lit()).toEqual(['Support'])
      press('ArrowDown')
      expect(lit()).toEqual(['Design'])
      press('ArrowUp')
      expect(lit()).toEqual(['Support'])
    })

    it('does nothing while the list is closed', () => {
      const { onChange, trigger, press } = open()
      fireEvent.click(trigger)
      press('m')
      press('Enter')
      expect(onChange).not.toHaveBeenCalled()
    })
  })
})

describe('InputSelection in a dialog', () => {
  // A real press on something that can't take focus moves focus to the nearest
  // ancestor that can: in a dialog, the dialog box (tabIndex -1). The list must
  // keep focus, or it reads the move as focus leaving and closes under the click.
  function press(target: HTMLElement) {
    fireEvent.pointerDown(target)
    const kept = !fireEvent.mouseDown(target)
    if (!kept) (target.closest('[tabindex]') as HTMLElement | null)?.focus()
    fireEvent.pointerUp(target)
    fireEvent.mouseUp(target)
    fireEvent.click(target)
  }

  it('picks an option pressed with the mouse, keeps the list open and focus in its search', async () => {
    const { Modal } = await import('../modal/modal')
    const onClose = vi.fn()
    const onChange = vi.fn()
    render(
      <Modal open title="Assign Job to…" onClose={onClose}>
        <InputSelection
          label="Assign to"
          multiple
          listSearchPlaceholder="Assign to…"
          options={[
            { value: 'bob', label: 'Bob Okafor' },
            { value: 'lucas', label: 'Lucas Chen' },
          ]}
          value={['bob']}
          onChange={onChange}
        />
      </Modal>,
    )
    fireEvent.click(screen.getByRole('combobox', { name: 'Assign to' }))
    const search = screen.getByRole('combobox', { name: 'Search Assign to' })
    search.focus()
    press(screen.getByText('Lucas Chen'))
    expect(onChange).toHaveBeenCalledWith(['bob', 'lucas'])
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(document.activeElement).toBe(search)
    expect(onClose).not.toHaveBeenCalled()
  })
})

// Figma's Assign Job modal (7964:213033 and 7964:213037): the list under a
// Selection field with a search is the Floating Input panel.
describe('InputSelection with a list search', () => {
  const PEOPLE = [
    { value: 'alice', label: 'Alice Morgan', icon: <span data-testid="avatar" /> },
    { value: 'bob', label: 'Bob Okafor', icon: <span /> },
    { value: 'lucas', label: 'Lucas Chen', icon: <span /> },
  ]
  function openList(extra: Partial<Parameters<typeof InputSelection>[0]> = {}) {
    const onChange = vi.fn()
    const footer = vi.fn()
    render(
      <InputSelection
        label="Assign to"
        multiple
        selectionStyle="chip"
        listSearchPlaceholder="Search…"
        listSearchLabel="Search people"
        footerAction={{ label: 'Invite new team members', onClick: footer, section: 'Add' }}
        options={PEOPLE}
        value={['alice']}
        onChange={onChange}
        {...extra}
      />,
    )
    fireEvent.click(screen.getByRole('combobox', { name: 'Assign to' }))
    return { onChange, footer }
  }

  it("is the docs' Floating Input: its search, Selected rows, and the footer under a title", () => {
    openList()
    const list = screen.getByRole('listbox', { name: 'Assign to' })
    const panel = list.closest('[data-floating-panel]') as HTMLElement
    expect(panel).toBeTruthy()
    // Figma: 2px under the field, as wide as it.
    expect(panel).toHaveClass('top-full', 'mt-[2px]', 'left-0', 'right-0')
    const search = within(panel).getByRole('combobox', { name: 'Search people' })
    expect(search).toHaveAttribute('placeholder', 'Search…')
    expect(search).toHaveAttribute('data-floating-search')
    expect(search.closest('[data-state]')?.querySelector('[data-part="icon"]')).toBeTruthy()
    expect(document.activeElement).toBe(search)
    // People first, in a section with a line under it; then the footer under "Add".
    const groups = within(panel).getAllByRole('group')
    expect(groups).toHaveLength(2)
    expect(groups[0]!.className).toContain('border-b')
    expect(within(groups[1]!).getByText('Add')).toBeTruthy()
    expect(within(groups[1]!).getByRole('option').textContent).toContain('Invite new team members')
    // A chosen person has Figma's check at the end; avatars sit in a 16px slot.
    const alice = within(groups[0]!).getByRole('option', { name: /Alice Morgan/ })
    expect(alice).toHaveAttribute('aria-selected', 'true')
    expect(alice.querySelector('[data-list-item-trailing]')).toBeTruthy()
    expect(alice.querySelector('[data-list-item-icon]')).toHaveClass('size-[16px]')
    expect(panel.querySelector('input[type="text"]:not([data-floating-search])')).toBeNull()
  })

  it('filters as you type, and the arrow keys and Enter pick a row', () => {
    const { onChange } = openList()
    const search = screen.getByRole('combobox', { name: 'Search people' })
    fireEvent.change(search, { target: { value: 'o' } })
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    fireEvent.keyDown(search, { key: 'ArrowDown' })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(onChange).toHaveBeenLastCalledWith(['alice', 'bob'])
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('No matches')).toBeTruthy()
  })

  it('Enter with nothing highlighted takes the best match', () => {
    const { onChange } = openList()
    const search = screen.getByRole('combobox', { name: 'Search people' })
    fireEvent.change(search, { target: { value: 'lu' } })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(onChange).toHaveBeenLastCalledWith(['alice', 'lucas'])
  })

  it('the footer closes the list and runs its action', () => {
    const { footer } = openList()
    fireEvent.click(screen.getByRole('option', { name: /Invite new team members/ }))
    expect(footer).toHaveBeenCalled()
  })
})

describe('InputSelection chips past the edge', () => {
  function row() {
    render(
      <InputSelection
        label="Assign to"
        multiple
        selectionStyle="chip"
        options={[
          { value: 'a', label: 'Jerry Demo' },
          { value: 'b', label: 'Alice Morgan' },
          { value: 'c', label: 'Bob Okafor' },
        ]}
        value={['a', 'b', 'c']}
      />,
    )
    const chip = screen.getByText('Jerry Demo')
    let element = chip.parentElement
    while (element && !element.className.includes('overflow-x-auto'))
      element = element.parentElement
    return element as HTMLElement
  }

  it('scroll sideways inside the field, with no scrollbar showing', () => {
    const tags = row()
    expect(tags).toHaveClass('overflow-x-auto', 'overflow-y-hidden', '[scrollbar-width:none]')
    expect(tags.className).not.toContain('overflow-hidden')
  })

  it("a mouse wheel's up and down move the chips left and right, then hand back to the page", () => {
    const tags = row()
    Object.defineProperty(tags, 'scrollWidth', { value: 500, configurable: true })
    Object.defineProperty(tags, 'clientWidth', { value: 300, configurable: true })
    const spin = (deltaY: number, deltaX = 0) => {
      const event = new WheelEvent('wheel', { deltaY, deltaX, bubbles: true, cancelable: true })
      tags.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(spin(120)).toBe(true)
    expect(tags.scrollLeft).toBe(120)
    expect(spin(500)).toBe(true)
    expect(tags.scrollLeft).toBe(200)
    // At the end: the page scrolls instead.
    expect(spin(50)).toBe(false)
    // A sideways trackpad swipe is the browser's own.
    expect(spin(5, 40)).toBe(false)
  })
})
