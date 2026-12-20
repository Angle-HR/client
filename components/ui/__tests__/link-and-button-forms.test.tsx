import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { IconButton, ListItemButton, ListItemDefault, Tabs, TextButton } from '@/components/ui'

// The candidate panel (Figma 10670:729527) draws List Item rows, IconButtons
// and a tab bar that aren't in a listbox or a toolbar. These are the forms
// added for it; each is "Not in Figma", where the parts are only drawn.

describe('IconButton with href', () => {
  it('is a link that opens a new tab safely', () => {
    render(
      <IconButton
        href="https://github.com/ada"
        target="_blank"
        aria-label="GitHub"
        icon={<span />}
      />,
    )
    const link = screen.getByRole('link', { name: 'GitHub' })
    expect(link).toHaveAttribute('href', 'https://github.com/ada')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).not.toHaveAttribute('type')
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('ListItemButton forms', () => {
  it('is a listbox option by default', () => {
    render(
      <ul role="listbox">
        <ListItemButton mainText="Ada" />
      </ul>,
    )
    expect(screen.getByRole('option', { name: 'Ada' })).toBeInTheDocument()
  })

  it('is a link, a button or a plain row when asked', () => {
    const onClick = vi.fn()
    render(
      <div>
        <ListItemButton as="link" href="tel:+44" mainText="+44" />
        <ListItemButton as="button" onClick={onClick} mainText="ada@example.com" />
        <ListItemButton as="static" mainText="Spain" />
      </div>,
    )
    expect(screen.getByRole('link', { name: '+44' })).toHaveAttribute('href', 'tel:+44')
    screen.getByRole('button', { name: 'ada@example.com' }).click()
    expect(onClick).toHaveBeenCalledTimes(1)
    const place = screen.getByText('Spain').closest('.group\\/list-item')
    expect(place?.tagName).toBe('DIV')
    // A plain row does nothing, so it has no hover fill.
    expect(place?.className).not.toContain('hover:bg-bg-transparent-light')
    expect(screen.queryByRole('option')).toBeNull()
  })
})

describe('ListItemDefault as a button', () => {
  it('is a button, not an option', () => {
    const onClick = vi.fn()
    render(<ListItemDefault as="button" onClick={onClick} mainText="Call on 12/12/25" />)
    const row = screen.getByRole('button', { name: 'Call on 12/12/25' })
    expect(row).toHaveAttribute('type', 'button')
    row.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('option')).toBeNull()
  })
})

describe('Tabs bar="selection"', () => {
  it('is Figma ATS/Selection: 44px, bg/secondary, a 1px line, tabs 6px in and touching', () => {
    render(
      <Tabs
        bar="selection"
        tabs={[
          { key: 'a', label: 'Overview' },
          { key: 'b', label: 'Notes', count: 2 },
        ]}
        value="a"
        onValueChange={() => undefined}
      />,
    )
    const list = screen.getByRole('tablist')
    const bar = list.closest('.overflow-clip')
    expect(bar?.className).toContain('h-[44px]')
    expect(bar?.className).toContain('border-b border-border-transparent-medium')
    expect(bar?.className).toContain('bg-bg-secondary')
    expect(bar?.className).not.toContain('shadow-[inset')
    expect(list.className).not.toMatch(/gap-\[/)
    expect(list.parentElement?.parentElement?.className).toContain('px-[6px]')
  })
})

describe('TextButton iconRightSize', () => {
  it('sizes the right icon box', () => {
    render(
      <TextButton iconRight={<span data-testid="icon" />} iconRightSize={11}>
        Download
      </TextButton>,
    )
    const box = screen.getByTestId('icon').parentElement
    expect(box).toHaveStyle({ width: '11px', height: '11px' })
  })
})
