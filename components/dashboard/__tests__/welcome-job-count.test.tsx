import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { WelcomeEmptyState } from '@/components/dashboard/dashboard-states'

afterEach(cleanup)

const text = () => document.body.textContent ?? ''

describe('the Home welcome', () => {
  it('invites a new workspace to create its first job, as Figma has it', () => {
    render(<WelcomeEmptyState verification="verified" jobCount={0} onCreateJob={() => {}} />)
    expect(text()).toContain('by creating your first Job.')
    expect(screen.getByRole('button', { name: 'Create my first job' })).toBeTruthy()
  })

  it('counts the jobs a workspace already has and opens them', () => {
    render(<WelcomeEmptyState verification="verified" jobCount={7} onCreateJob={() => {}} />)
    expect(text()).toContain('You have 7 jobs so far.')
    expect(text()).not.toContain('first')
    expect(screen.getByRole('button', { name: 'Go to jobs' })).toBeTruthy()
  })

  it('says "1 job", and counts them while the account is reviewed', () => {
    render(<WelcomeEmptyState verification="pending" jobCount={1} onCreateJob={() => {}} />)
    expect(text()).toContain('In the meantime, you can manage your 1 job.')
  })

  it('hides the button while the count loads, so its words never change under the pointer', () => {
    render(<WelcomeEmptyState verification="verified" loading onCreateJob={() => {}} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
