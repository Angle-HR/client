import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { requests } from '@/lib/requests'
import { toShortId } from '@/lib/short-id'

import { JobFlowHeader } from '../create/job-flow-header'

import type { JobFlowStep } from '../create/job-flow-header'

const JOB = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'
const short = toShortId(JOB)

/** The header of a saved job, with its team. */
function renderSaved(current: JobFlowStep, status = 'draft') {
  vi.spyOn(requests, 'getJob').mockResolvedValue({
    id: JOB,
    status,
    revision: 1,
    created_by: 'u-me',
  })
  vi.spyOn(requests, 'listPeople').mockResolvedValue([
    { id: 'u-me', name: 'Jerry Demo', email: 'me@example.test', colour: 'orange' },
  ])
  vi.spyOn(requests, 'getJobMembers').mockResolvedValue([
    { user_id: 'u-bob', name: 'Bob Okafor', role: 'interviewer' },
  ])
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <JobFlowHeader current={current} mode="create" jobId={JOB} />
    </QueryClientProvider>,
  )
}

function trail() {
  return within(screen.getByRole('navigation', { name: 'Job creation steps' }))
}

describe('JobFlowHeader step trail', () => {
  it('links every other step of a saved job, for the same job', () => {
    renderSaved('Permissions')
    expect(trail().getByRole('link', { name: 'Job details' })).toHaveAttribute(
      'href',
      `/dashboard/jobs/new?job=${short}`,
    )
    expect(trail().getByRole('link', { name: 'Application form' })).toHaveAttribute(
      'href',
      `/dashboard/jobs/new/application?job=${short}`,
    )
    expect(trail().getByRole('link', { name: 'Publish' })).toHaveAttribute(
      'href',
      `/dashboard/jobs/new/publish?job=${short}`,
    )
  })

  it('leaves the open step as plain text', () => {
    renderSaved('Permissions')
    expect(trail().queryByRole('link', { name: 'Permissions' })).toBeNull()
    expect(trail().getByText('Permissions').closest('li')).toHaveAttribute('aria-current', 'step')
  })

  it.each([
    ['Job details', 'draft'],
    ['Application form', 'published'],
    ['Permissions', 'paused'],
    ['Publish', 'closed'],
  ] as const)("shows the job's team on %s, for a %s job", async (step, status) => {
    renderSaved(step, status)
    expect(
      await screen.findByRole('img', {
        name: 'Team: Jerry Demo, Can manage; Bob Okafor, Can Review',
      }),
    ).toBeTruthy()
  })

  it('links the other steps without a job before the first save', () => {
    render(<JobFlowHeader current="Application form" mode="create" />)
    expect(trail().getByRole('link', { name: 'Job details' })).toHaveAttribute(
      'href',
      '/dashboard/jobs/new',
    )
    expect(trail().getByRole('link', { name: 'Permissions' })).toHaveAttribute(
      'href',
      '/dashboard/jobs/new/permissions',
    )
    expect(trail().queryByRole('link', { name: 'Application form' })).toBeNull()
  })

  it('Preview runs the step’s hand-over', () => {
    const onPreview = vi.fn()
    render(<JobFlowHeader current="Job details" mode="create" onPreview={onPreview} />)
    fireEvent.click(screen.getByRole('button', { name: /Preview/ }))
    expect(onPreview).toHaveBeenCalledTimes(1)
  })
})
