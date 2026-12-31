import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ContactDetails } from '@/components/applications/contact-details'
import { toApplicantDetail, type ApplicantDetail } from '@/lib/applications/api'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'

import type { ApiContactInfo } from '@/lib/applications/api-types'
import type { ContactInfo } from '@/lib/applications/contact-info'

const KEY = queryKeys.application('j1', 'a1')
const toasts: Array<{ message: string; onUndo?: () => void }> = []
const save = vi.spyOn(requests, 'setContactInfo')

function Section({ canEdit }: { canEdit: boolean }) {
  const { data } = useQuery<ApplicantDetail>({ queryKey: KEY, enabled: false })
  return (
    <ContactDetails
      jobId="j1"
      detail={data!}
      contact={{ phone: '+44 7700 900111', links: [] }}
      canEdit={canEdit}
      onToast={(toast) => toasts.push(toast)}
    />
  )
}

function show(contact_info?: ApiContactInfo[], canEdit = true) {
  const client = new QueryClient()
  client.setQueryData(
    KEY,
    toApplicantDetail({ id: 'a1', email: 'ada@example.test', country: 'GB', contact_info }),
  )
  render(
    <QueryClientProvider client={client}>
      <Section canEdit={canEdit} />
    </QueryClientProvider>,
  )
}

const more = () => screen.getByRole('button', { name: 'Add more info' })
async function choose(name: string) {
  fireEvent.click(more())
  fireEvent.click(await screen.findByRole('option', { name }))
}
function fill(field: string, value: string) {
  fireEvent.change(screen.getByRole('textbox', { name: field }), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

beforeEach(() => {
  toasts.length = 0
  save.mockReset()
  save.mockImplementation(async (_job, _app, items) => [...items] as ContactInfo[])
})

describe('Add more info', () => {
  it('adds an email in place of the button, then Undo takes it off', async () => {
    show([])
    await choose('Email address')
    expect(screen.queryByRole('button', { name: 'Add more info' })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Email address' })).toHaveFocus()

    fill('Email address', 'ada@home.test')
    expect(await screen.findByText('ada@home.test')).toBeInTheDocument()
    expect(more()).toHaveFocus()
    expect(toasts.at(-1)?.message).toBe('Email address added')

    toasts.at(-1)!.onUndo!()
    await waitFor(() => expect(screen.queryByText('ada@home.test')).toBeNull())
    expect(save).toHaveBeenLastCalledWith('j1', 'a1', [])
  })

  it('reads a phone number as the candidate’s country’s', async () => {
    show([])
    await choose('Phone number')
    fill('Phone number', '07700 900222')
    expect(await screen.findByText('+447700900222')).toBeInTheDocument()
  })

  it('says what is wrong when Save is pressed, and sends nothing', async () => {
    show([])
    await choose('Email address')
    fill('Email address', 'ada@')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a full email address')
    fill('Email address', 'ADA@example.test')
    expect(screen.getByRole('alert')).toHaveTextContent('This address is already here.')
    expect(save).not.toHaveBeenCalled()
  })

  it('keeps what was typed when it doesn’t save', async () => {
    save.mockRejectedValueOnce(new Error('500'))
    show([])
    await choose('Website')
    fill('Website', 'ada.example.com')
    expect(await screen.findByRole('alert')).toHaveTextContent('That didn’t save. Try again.')
    expect(screen.getByRole('textbox', { name: 'Website' })).toHaveValue('ada.example.com')
  })

  it('Escape cancels, and the button takes focus back', async () => {
    show([])
    await choose('Website')
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Website' }), { key: 'Escape' })
    expect(more()).toHaveFocus()
  })

  it('edits an added row in its own place, and removes it', async () => {
    show([{ id: 'c1', type: 'phone', value: '+447700900222' }])
    fireEvent.click(screen.getByRole('button', { name: 'Edit phone number +447700900222' }))
    // The candidate's own number has no pencil, and the button stays.
    expect(more()).toBeInTheDocument()
    fill('Phone number', '+447700900333')
    expect(await screen.findByText('+447700900333')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Edit phone number +447700900333' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove phone number' }))
    await waitFor(() => expect(screen.queryByText('+447700900333')).toBeNull())
    toasts.at(-1)!.onUndo!()
    expect(await screen.findByText('+447700900333')).toBeInTheDocument()
  })

  it('offers a profile once, then its edit', async () => {
    show([{ id: 'c1', type: 'github', value: 'https://github.com/ada' }])
    expect(screen.getByRole('link', { name: /GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/ada',
    )
    fireEvent.click(more())
    const list = await screen.findByRole('listbox', { name: 'Add more info' })
    expect(within(list).queryByRole('option', { name: 'GitHub' })).toBeNull()
    fireEvent.click(within(list).getByRole('option', { name: 'Edit GitHub' }))
    expect(screen.getByRole('textbox', { name: 'GitHub' })).toHaveValue('https://github.com/ada')
  })

  it('isn’t there when the server can’t keep it, or for someone who can only read', () => {
    show(undefined)
    expect(screen.queryByRole('button', { name: 'Add more info' })).toBeNull()
    show([{ id: 'c1', type: 'phone', value: '+447700900222' }], false)
    expect(screen.getByText('+447700900222')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^(Add more info|Edit)/ })).toBeNull()
  })
})
