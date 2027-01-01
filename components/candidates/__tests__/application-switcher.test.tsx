// The profile's own way from one of a person's applications to another.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { ApplicationSwitcher } from '@/components/candidates/other-applications'
import { otherApplicationHref } from '@/lib/candidates/links'
import { requests } from '@/lib/requests'

import type { PersonApplication } from '@/lib/candidates/api'

const person = (id: number): PersonApplication => ({
  applicationId: `a${id}`,
  jobId: `j${id}`,
  jobTitle: `Job ${id}`,
  stage: { name: 'Applied', kind: 'applied' },
})
const show = (others: PersonApplication[]) => {
  const asked = vi.spyOn(requests, 'getOtherApplications').mockResolvedValue(others)
  const onOpen = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ApplicationSwitcher
        jobId="j0"
        appId="a0"
        jobTitle="Chef"
        stage={{ name: 'Offer', kind: 'offer' }}
        onOpen={onOpen}
      />
    </QueryClientProvider>,
  )
  return { asked, onOpen }
}
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('shows nothing for someone with one application', async () => {
  const { asked } = show([])
  await waitFor(() => expect(asked).toHaveBeenCalledWith('j0', 'a0'))
  expect(screen.queryByRole('button')).toBeNull()
})

it('says which job this is, and opens another', async () => {
  const { onOpen } = show([person(1), person(2)])
  const button = await screen.findByRole('button', { name: 'Applied for Chef +2' })
  fireEvent.click(button)
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('ChefOffer')
  // The one that is open already only closes the menu.
  fireEvent.click(screen.getByRole('option', { name: /Chef/ }))
  expect(onOpen).not.toHaveBeenCalled()
  expect(screen.queryByRole('option')).toBeNull()
  fireEvent.click(button)
  fireEvent.click(screen.getByRole('option', { name: /Job 2/ }))
  expect(onOpen).toHaveBeenCalledWith(person(2))
})

it('has a search once there are many', async () => {
  show(Array.from({ length: 9 }, (_, i) => person(i + 1)))
  fireEvent.click(await screen.findByRole('button', { name: 'Applied for Chef +9' }))
  fireEvent.change(screen.getByLabelText('Search jobs'), {
    target: { value: 'job 7' },
  })
  expect(screen.getAllByRole('option').map((item) => item.textContent)).toEqual(['Job 7Applied'])
})

it('keeps the way back to the list, and the size of the profile', () => {
  const to = { applicationId: 'a1', jobId: 'j1' }
  const query = '?from=candidates&list=tab%3Dhired'
  expect(otherApplicationHref(to, query, true)).toBe(
    '/dashboard/jobs/j1/applications?from=candidates&list=tab%3Dhired&candidate=a1&full=1',
  )
  expect(otherApplicationHref(to, `${query}&full=1`, false)).not.toContain('full=')
})
