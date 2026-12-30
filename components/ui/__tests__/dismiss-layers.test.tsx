import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FilterMenu } from '@/components/applications/filter-menu'
import { SelectionToolbar } from '@/components/jobs/selection-toolbar'
import { NO_FILTERS } from '@/lib/applications/filters'

import { InputSelection } from '../input-selection/input-selection'
import { Modal } from '../modal/modal'
import { CompanySelector } from '../sidebar/company-selector'

// Menus, dialogs and selections all close through useDismiss, so Escape goes
// to whichever opened last, and only to it.

afterEach(cleanup)

const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })

function DialogWithList({ onClose }: { onClose: () => void }): ReactElement {
  return (
    <Modal open title="Assign" onClose={onClose}>
      <InputSelection
        label="Team"
        options={[
          { value: 'sales', label: 'Sales' },
          { value: 'design', label: 'Design' },
        ]}
      />
    </Modal>
  )
}

describe('Escape goes to the newest layer', () => {
  it('a list open in a dialog closes first, then the dialog', () => {
    const onClose = vi.fn()
    render(<DialogWithList onClose={onClose} />)
    fireEvent.click(screen.getByRole('combobox'))
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true')

    escape()
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
    expect(onClose).not.toHaveBeenCalled()

    escape()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('a dialog over a selection closes, and the selection stays', () => {
    const onClear = vi.fn()
    function Page(): ReactElement {
      const [open, setOpen] = useState(false)
      return (
        <>
          <SelectionToolbar
            count={2}
            statusOptions={['closed']}
            showClosingDate={false}
            onChangeStatus={() => {}}
            onDelete={() => setOpen(true)}
            onClear={onClear}
          />
          <Modal open={open} title="Delete jobs" onClose={() => setOpen(false)}>
            <button type="button">Delete</button>
          </Modal>
        </>
      )
    }
    render(<Page />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected jobs' }))
    expect(screen.getByRole('dialog', { name: 'Delete jobs' })).toBeInTheDocument()

    escape()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onClear).not.toHaveBeenCalled()

    escape()
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('the selection bar closes its menu first, gives focus back, then drops the selection', () => {
    const onClear = vi.fn()
    render(
      <SelectionToolbar
        count={1}
        statusOptions={['closed']}
        showClosingDate={false}
        onChangeStatus={() => {}}
        onClear={onClear}
      />,
    )
    const more = screen.getByRole('button', { name: 'More actions' })
    fireEvent.click(more)
    screen.getByRole('menuitem', { name: 'Copy links' }).focus()

    escape()
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(more)
    expect(onClear).not.toHaveBeenCalled()

    escape()
    expect(onClear).toHaveBeenCalledTimes(1)
  })
})

describe('menus that closed only on a press outside now take Escape too', () => {
  it('the candidates Filter menu', () => {
    render(<FilterMenu tags={[]} value={NO_FILTERS} onChange={() => {}} />)
    const trigger = screen.getByRole('button', { name: 'Filter' })
    fireEvent.click(trigger)
    screen.getByRole('listbox', { name: 'Filter by' }).focus()

    escape()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(document.activeElement).toBe(trigger)
  })

  it('the sidebar company menu gives focus back to its trigger', () => {
    const company = { id: 'c1', name: 'Angle' }
    render(<CompanySelector currentCompany={company} companies={[company]} />)
    const trigger = screen.getByRole('button', { name: /Angle/ })
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    screen.getAllByRole('option')[0]?.focus()

    escape()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(document.activeElement).toBe(trigger)
  })
})
