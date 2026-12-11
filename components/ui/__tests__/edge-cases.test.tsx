// Code-only behaviour for worst-case data and phones (none of it is in Figma):
// long text, big counts, small targets, keyboard use and smooth dragging.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { Avatar } from '../avatar/avatar'
import { AvatarStack } from '../avatar/avatar-stack'
import { CodeField } from '../input-code/code-field'
import { InputSelection } from '../input-selection/input-selection'
import { ListItemDefault } from '../list/list-item-default'
import { ListItemPicker } from '../list/list-item-picker'
import { ListItemProd } from '../list/list-item-prod'
import { formatCount } from '../shared/format-count'
import { graphemes } from '../shared/graphemes'
import { TabItem } from '../tabs/tab-item'
import { Chip } from '../tags/chip'
import { ChipRemoveButton } from '../tags/chip-remove-button'
import { Tag } from '../tags/tag'
import { TagRemoveButton } from '../tags/tag-remove-button'
import { TextareaField } from '../textarea/textarea-field'

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', function ResizeObserver() {
    return { observe: () => {}, unobserve: () => {}, disconnect: () => {} }
  })
})

const classes = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/)

/** jsdom has no layout: pretend the element's text is `content`px wide in `box`px. */
function measure(el: Element, content: number, box: number) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: content })
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: box })
}

describe('long text stays inside its container', () => {
  it('tags and chips are never wider than their container; the label ends in "…"', () => {
    render(
      <>
        <Tag label="A very long tag label" removable />
        <Chip label="A very long chip label" removable />
      </>,
    )
    for (const label of ['A very long tag label', 'A very long chip label']) {
      const text = screen.getByText(label)
      expect(classes(text)).toContain(label.includes('tag') ? 'truncate-cap' : 'text-ellipsis')
      const root = text.closest('.inline-flex.h-\\[20px\\]')!
      expect(classes(root)).toEqual(expect.arrayContaining(['max-w-full', 'min-w-0']))
    }
  })

  it("a Picker's title shortens from its end instead of losing both sides", () => {
    render(<ListItemPicker title="Benachrichtigungseinstellungen" />)
    const title = screen.getByText('Benachrichtigungseinstellungen')
    expect(classes(title)).toContain('truncate-cap')
    expect(classes(title.parentElement!.parentElement)).toEqual(
      expect.arrayContaining(['max-w-full', 'min-w-0']),
    )
  })
})

describe('cut-off text shows the full text on hover', () => {
  it('a truncated tag label gets a title; one that fits does not', () => {
    render(<Tag label="Senior Product Designer" />)
    const label = screen.getByText('Senior Product Designer')
    measure(label, 200, 80)
    fireEvent.pointerEnter(label)
    expect(label).toHaveAttribute('title', 'Senior Product Designer')
    measure(label, 80, 200)
    fireEvent.pointerEnter(label)
    expect(label).not.toHaveAttribute('title')
  })

  it('list rows: the main text or a sub-text being cut off gives the row its full text', () => {
    render(
      <ul>
        <ListItemDefault mainText="Christopher Montgomery" subText="Lagos" />
      </ul>,
    )
    const main = screen.getByText('Christopher Montgomery')
    const text = main.parentElement!
    measure(text, 100, 100)
    measure(main, 300, 120)
    fireEvent.pointerEnter(text)
    expect(text).toHaveAttribute('title', 'Christopher MontgomeryLagos')
  })

  it("Prod's title and chips do it too", () => {
    render(
      <>
        <ul>
          <ListItemProd title="12 Allen Avenue, Ikeja GRA" />
        </ul>
        <Chip label="Victoria Adetunji-Okonkwo" />
      </>,
    )
    for (const name of ['12 Allen Avenue, Ikeja GRA', 'Victoria Adetunji-Okonkwo']) {
      const el = screen.getByText(name)
      measure(el, 300, 100)
      fireEvent.pointerEnter(el)
      expect(el).toHaveAttribute('title', name)
    }
  })
})

describe('whole characters', () => {
  it('never splits an emoji, a flag or an accented letter', () => {
    expect(graphemes('👩🏽‍💻🇳🇬é')).toEqual(['👩🏽‍💻', '🇳🇬', 'é'])
  })
})

describe('big numbers are grouped', () => {
  it('formats counts with commas', () => {
    expect(formatCount(1284)).toBe('1,284')
    expect(formatCount(12)).toBe('12')
  })

  it("a tab's count and the avatar stack's more tile", () => {
    render(<TabItem label="Applicants" count={1284} />)
    expect(screen.getByText('1,284')).toBeInTheDocument()
    const faces = Array.from({ length: 1290 }, (_, i) => <Avatar key={i} text="A" />)
    render(<AvatarStack maxVisible={6}>{faces}</AvatarStack>)
    expect(screen.getByRole('img', { name: '1,284 more' })).toBeInTheDocument()
  })
})

describe('phones', () => {
  const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')

  it('no tap flash, no double-tap wait on controls, no label selection on a long press', () => {
    expect(css).toMatch(/-webkit-tap-highlight-color: transparent/)
    expect(css).toMatch(/\[role='tab'\] \{\s*touch-action: manipulation/)
    expect(css).toMatch(/\[role='tab'\] \{\s*-webkit-user-select: none;\s*user-select: none/)
  })

  it('small targets get an invisible 24px hit area', () => {
    // 20px remove buttons: 2px each side.
    for (const Remove of [TagRemoveButton, ChipRemoveButton]) {
      const { container, unmount } = render(<Remove aria-label="Remove" />)
      expect(classes(container.querySelector('button'))).toEqual(
        expect.arrayContaining(['relative', 'after:absolute', 'after:-inset-[2px]']),
      )
      unmount()
    }
    // 14px resize corners: 5px each side.
    for (const field of [<TextareaField key="t" aria-label="Notes" />, <CodeField key="c" />]) {
      const { container, unmount } = render(field)
      const handle = container.querySelector('[data-resize-handle]')
      expect(classes(handle)).toEqual(
        expect.arrayContaining(['size-[14px]', 'after:absolute', 'after:-inset-[5px]']),
      )
      unmount()
    }
  })
})

describe('the selection dropdown', () => {
  const options = [
    { value: 'design', label: 'Design' },
    { value: 'sales', label: 'Sales' },
  ]
  const listbox = () => screen.queryByRole('listbox')
  const slot = () => listbox()?.closest('.absolute')

  it('a click fades and scales it in with a strong ease-out, 150ms in and 100ms out', () => {
    vi.useFakeTimers()
    render(<InputSelection label="Team" options={options} />)
    fireEvent.click(screen.getByRole('combobox'), { detail: 1 })
    expect(classes(slot()!)).toEqual(
      expect.arrayContaining(['ease-out-strong', 'opacity-0', 'scale-[0.96]', 'duration-100']),
    )
    // Tailwind's scale-* sets the CSS scale property, not transform, so the
    // transition has to name scale or the list snaps between sizes.
    expect(classes(slot()!)).toContain('transition-[opacity,scale]')
    act(() => vi.advanceTimersToNextFrame())
    expect(classes(slot()!)).toEqual(expect.arrayContaining(['opacity-100', 'duration-150']))
    fireEvent.click(screen.getByRole('combobox'), { detail: 1 })
    // Clicks go through the list while it fades out.
    expect(classes(slot()!)).toEqual(
      expect.arrayContaining(['opacity-0', 'duration-100', 'pointer-events-none']),
    )
    act(() => vi.advanceTimersByTime(100))
    expect(listbox()).toBeNull()
    vi.useRealTimers()
  })

  it('opened and closed from the keyboard, it appears and goes at once', () => {
    render(<InputSelection label="Team" options={options} />)
    // Enter or Space on the trigger is a click with no pointer (detail 0).
    fireEvent.click(screen.getByRole('combobox'), { detail: 0 })
    expect(classes(slot()!)).toContain('opacity-100')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(listbox()).toBeNull()
  })
})
