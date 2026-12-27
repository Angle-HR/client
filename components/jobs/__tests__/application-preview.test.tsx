import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApplicationPreview } from '@/components/jobs/create/application-preview'
import { LEGAL_TEXT } from '@/lib/careers/legal-text'
import { defaultApplicationForm } from '@/lib/jobs/application-form'

afterEach(cleanup)

const JOB = {
  title: 'Lead',
  companyName: 'Acme',
  location: 'Lagos',
  workplace: 'Remote',
  employmentType: 'Full-time',
  team: 'Design',
  pay: 'GBP 40,000 - 50,000 per year',
  seniority: 'Senior',
  experience: '',
  skills: 'Figma, Research',
  descriptionHtml: '<p>Lead the team</p>',
}

function show(tab: 'overview' | 'application', onTabChange = vi.fn(), job = JOB) {
  render(
    <ApplicationPreview
      job={job}
      questions={defaultApplicationForm().questions}
      tab={tab}
      onTabChange={onTabChange}
    />,
  )
  return onTabChange
}

describe('the phone beside the application form (Figma 9270:378222)', () => {
  it('lists location, employment type and department above the tabs', () => {
    show('application')
    expect([...document.querySelectorAll('dt')].map((row) => row.textContent)).toEqual([
      'Location',
      'Employment type',
      'Department',
    ])
  })

  it('ends the form with Submit and the text candidates see', () => {
    show('application')
    expect(screen.getByText('SUBMIT APPLICATION')).toBeTruthy()
    expect(screen.getByText(LEGAL_TEXT)).toBeTruthy()
  })

  it('draws the CV box with a normal Attach button, and links with https://', () => {
    show('application')
    expect(screen.getByText('Attach').closest('button')?.disabled).toBe(false)
    expect(screen.getAllByText('https://')).toHaveLength(2)
  })

  it('keeps the fields display only', () => {
    show('application')
    expect(screen.getByText('SUBMIT APPLICATION').closest('[inert]')).toBeTruthy()
    expect(screen.getByRole('tablist').closest('[inert]')).toBeNull()
  })

  it('not in Figma: shows on Overview what was filled in on Job details', () => {
    show('overview')
    expect(screen.getByRole('heading', { name: 'Lead' })).toBeTruthy()
    // Experience is empty, so its row is left out.
    expect([...document.querySelectorAll('dt')].map((row) => row.textContent)).toEqual([
      'Location',
      'Employment type',
      'Department',
      'Workplace type',
      'Pay',
      'Seniority',
      'Skills',
    ])
    expect(screen.getByText('GBP 40,000 - 50,000 per year')).toBeTruthy()
    expect(screen.getByText('Lead the team')).toBeTruthy()
    expect(screen.queryByText(/No description yet/)).toBeNull()
    expect(screen.getByText('Apply for the Job')).toBeTruthy()
  })

  it.each(['', '<p></p>', '<p>&nbsp;</p>'])(
    'not in Figma: says when the job has no description yet (%j)',
    (descriptionHtml) => {
      show('overview', undefined, { ...JOB, descriptionHtml })
      expect(screen.getByText('No description yet. Add one in Job details.')).toBeTruthy()
    },
  )

  it('not in Figma: keeps the tabs at the top while the rest scrolls under them', () => {
    show('application')
    const tabs = screen.getByRole('tablist')
    // Sticky only works as a direct child of the scroller, on the phone's own fill.
    expect(tabs.className).toContain('sticky top-0')
    expect(tabs.className).toContain('bg-bg-secondary')
    expect(tabs.parentElement?.className).toContain('overflow-y-auto')
  })

  it('changes tab on a click and with the arrow keys', () => {
    const onTabChange = show('application')
    fireEvent.click(screen.getByRole('tab', { name: 'Overview' }))
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight' })
    expect(onTabChange.mock.calls).toEqual([['overview'], ['overview']])
  })
})
