import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { toShortId } from '@/lib/short-id'

import { JobFlowHeader } from '../create/job-flow-header'

const JOB = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'
const short = toShortId(JOB)

function trail() {
  return within(screen.getByRole('navigation', { name: 'Job creation steps' }))
}

describe('JobFlowHeader step trail', () => {
  it('links every other step of a saved job, for the same job', () => {
    render(<JobFlowHeader current="Permissions" mode="create" jobId={JOB} />)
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
    render(<JobFlowHeader current="Permissions" mode="create" jobId={JOB} />)
    expect(trail().queryByRole('link', { name: 'Permissions' })).toBeNull()
    expect(trail().getByText('Permissions').closest('li')).toHaveAttribute('aria-current', 'step')
  })

  it('has no step links before the job is saved, only the way back to Jobs', () => {
    render(<JobFlowHeader current="Job details" mode="create" />)
    const links = trail().getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveTextContent('Jobs')
  })
})
