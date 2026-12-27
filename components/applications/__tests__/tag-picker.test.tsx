import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { TagPicker } from '@/components/applications/tag-picker'

import type { Tag } from '@/lib/applications/pipeline'

const STRONG: Tag = { id: 't1', name: 'Strong', color: 'green' }
const VISA: Tag = { id: 't2', name: 'Needs visa', color: 'orange' }

function search(text: string): HTMLElement {
  const field = screen.getByRole('combobox', { name: 'Search tags' })
  fireEvent.change(field, { target: { value: text } })
  return field
}

describe('TagPicker', () => {
  it('ticks the tags that are on, and stays open while you pick', () => {
    const onToggle = vi.fn()
    render(<TagPicker tags={[STRONG, VISA]} applied={[STRONG]} onToggle={onToggle} />)
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('option', { name: 'Strong' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('option', { name: 'Needs visa' }))
    expect(onToggle).toHaveBeenCalledWith(VISA, true)
    expect(screen.getByRole('listbox', { name: 'Tags' })).toBeInTheDocument()
  })

  it('opens over the page, outside whatever holds the tags', () => {
    const { container } = render(<TagPicker tags={[STRONG]} applied={[]} onToggle={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add tag' }))
    expect(container.contains(screen.getByRole('listbox', { name: 'Tags' }))).toBe(false)
  })

  it('Enter makes a tag that isn’t there, then the search clears', () => {
    const onCreate = vi.fn((_name: string, created: () => void) => created())
    render(<TagPicker tags={[STRONG]} applied={[]} onToggle={vi.fn()} onCreate={onCreate} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add tag' }))
    const field = search(' Referral ')
    fireEvent.keyDown(field, { key: 'ArrowDown' })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onCreate).toHaveBeenCalledWith('Referral', expect.any(Function))
    expect(field).toHaveValue('')
  })

  it('offers Create only for a new name, and only when allowed', () => {
    const props = { tags: [STRONG], applied: [], onToggle: vi.fn() }
    const { rerender } = render(<TagPicker {...props} onCreate={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add tag' }))
    search('strong')
    expect(screen.queryByRole('option', { name: /Create/ })).toBeNull()
    search('Stro')
    expect(screen.getByRole('option', { name: 'Create “Stro”' })).toBeInTheDocument()
    rerender(<TagPicker {...props} />)
    search('zzz')
    expect(screen.queryByRole('option', { name: /Create/ })).toBeNull()
    expect(screen.getByText('No matches')).toBeInTheDocument()
  })

  it('only shows the tags when they can’t be changed', () => {
    render(<TagPicker tags={[STRONG]} applied={[STRONG]} />)
    expect(screen.getByText('Strong')).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
