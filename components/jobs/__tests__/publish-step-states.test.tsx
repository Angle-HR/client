import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PublishStep } from '@/components/jobs/create/publish-step'

afterEach(cleanup)

function renderStep(props: Partial<Parameters<typeof PublishStep>[0]> = {}) {
  render(
    <PublishStep
      backHref="/dashboard/jobs"
      view={null}
      publishDisabled
      indexing
      onIndexingChange={() => {}}
      autoPublish={false}
      onAutoPublishChange={() => {}}
      onPublish={() => {}}
      {...props}
    />,
  )
}

describe('the Publish step before its compliance check is back', () => {
  it('says the check is running, so the off publish buttons have a reason', () => {
    renderStep({ checking: 'loading' })
    const status = screen.getByRole('status')
    expect(status.textContent).toContain('Checking this job…')
    expect(status.textContent).toContain('Publishing unlocks when it finishes.')
    expect(status.querySelector('[data-spinner]')?.getAttribute('class')).toContain('size-[14px]')
  })

  it('says the check failed and offers to run it again', () => {
    const retry = vi.fn()
    renderStep({ checking: 'failed', onRetryCheck: retry })
    expect(screen.getByRole('alert').textContent).toContain('Compliance check failed')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('shows the result, not a waiting line, once the check is back', () => {
    renderStep({ view: { state: 'compliant', bullets: ['All clear.'] } })
    expect(screen.queryByText('Checking this job…')).toBeNull()
    expect(screen.getByText('Compliant')).toBeTruthy()
    expect(document.querySelector('[data-spinner]')).toBeNull()
  })
})
