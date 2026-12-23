import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CandidateApplicationForm } from '../candidate-application-form'

import type { CareersJob } from '@/lib/careers/types'

const mutate = vi.hoisted(() => vi.fn())
vi.mock('@/lib/mutations', () => ({
  useSubmitApplication: () => ({ mutate, isPending: false }),
}))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))

const JOB: CareersJob = {
  id: 'job1',
  title: 'Designer',
  team: 'Design',
  workplace: 'Remote',
  employmentType: 'Full time',
  descriptionHtml: '',
  questions: [],
  placeholders: {},
  markets: ['UK'],
  privacyNoticeUrl: 'https://acme.test/privacy',
}

const show = (job: Partial<CareersJob> = {}) =>
  render(<CandidateApplicationForm companyName="Acme" job={{ ...JOB, ...job }} />)
const send = () => fireEvent.click(screen.getByRole('button', { name: 'SUBMIT APPLICATION' }))
const privacy = () => screen.getByRole('checkbox', { name: /privacy notice/ })
const consent = () => screen.getByRole('checkbox', { name: /I consent to Acme/ })

describe('consent on the apply form', () => {
  beforeEach(() => mutate.mockClear())

  it('starts unticked, and sends nothing until both boxes are ticked', () => {
    show({ consentRequired: true })
    expect(privacy()).not.toBeChecked()
    expect(consent()).not.toBeChecked()
    send()
    expect(mutate).not.toHaveBeenCalled()
    expect(privacy()).toHaveAccessibleDescription('Confirm that you have read the privacy notice.')
    expect(consent()).toHaveAccessibleDescription('Give your consent to continue.')

    fireEvent.click(privacy())
    send()
    expect(mutate).not.toHaveBeenCalled()

    fireEvent.click(consent())
    expect(screen.queryByText('Give your consent to continue.')).toBeNull()
    send()
    expect(mutate.mock.calls[0]![0].declaration).toEqual({
      country: 'GB',
      privacyAcknowledged: true,
      consent: true,
    })
  })

  it('does not ask for consent, or record any, when the job does not rely on it', () => {
    show()
    expect(screen.queryByRole('checkbox', { name: /I consent/ })).toBeNull()
    fireEvent.click(privacy())
    send()
    expect(mutate.mock.calls[0]![0].declaration).toEqual({
      country: 'GB',
      privacyAcknowledged: true,
      consent: false,
    })
  })

  it('links to the employer’s privacy notice when there is one', () => {
    const { unmount } = show()
    expect(screen.getByRole('link', { name: 'privacy notice' })).toHaveAttribute(
      'href',
      'https://acme.test/privacy',
    )
    unmount()
    show({ privacyNoticeUrl: undefined })
    expect(screen.queryByRole('link', { name: 'privacy notice' })).toBeNull()
  })
})
