import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CompanyMark } from '../company-mark'
import { JobPageView } from '../public-job-page'

import type { CareersJob } from '@/lib/careers/types'

vi.mock('@/lib/mutations', () => ({
  useSubmitApplication: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))
afterEach(cleanup)

const JOB: CareersJob = {
  id: 'job1',
  title: 'Designer',
  team: 'Design',
  workplace: 'Remote',
  employmentType: 'Full time',
  descriptionHtml: '<p>About the job</p>',
  questions: [],
  placeholders: {},
  markets: ['UK'],
}
const show = (preview = false) =>
  render(
    <JobPageView
      slug="acme"
      company={{ name: 'Northwind Studio', about: '' }}
      job={JOB}
      preview={preview}
    />,
  )

describe('the company mark (Figma 9346:561644)', () => {
  it('is one letter, not two, when there is no logo', () => {
    const { container } = render(<CompanyMark name="Northwind Studio" size={20} />)
    expect(container.textContent).toBe('N')
    expect(container.querySelector('img')).toBeNull()
  })

  it('is the logo when there is one', () => {
    const { container } = render(
      <CompanyMark name="Northwind Studio" logo="https://cdn.test/logo.png" size={24} />,
    )
    expect(container.querySelector('img')?.getAttribute('src')).toContain('logo.png')
    expect(container.textContent).toBe('')
  })
})

describe("the job page's tabs (Figma 9328:560487)", () => {
  const tab = (name: string) => screen.getByRole('tab', { name })

  it('each name the panel they open, and only the open one shows', () => {
    show()
    for (const name of ['Job description', 'Application form']) {
      fireEvent.click(tab(name))
      expect(tab(name)).toHaveAttribute('aria-selected', 'true')
      const panel = screen.getByRole('tabpanel', { name })
      expect(panel.id).toBe(tab(name).getAttribute('aria-controls'))
      expect(screen.getAllByRole('tabpanel')).toHaveLength(1)
    }
  })

  it('move with the arrows, Home and End, taking focus along', () => {
    show()
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key })
    tab('Job description').focus()
    for (const [key, name] of [
      ['ArrowRight', 'Application form'],
      ['ArrowRight', 'Job description'],
      ['ArrowLeft', 'Application form'],
      ['Home', 'Job description'],
      ['End', 'Application form'],
    ] as const) {
      press(key)
      expect(document.activeElement).toBe(tab(name))
      expect(tab(name)).toHaveAttribute('aria-selected', 'true')
    }
  })

  it('Apply opens the form, where neither it nor the description is left', () => {
    show()
    expect(screen.queryByRole('img', { name: 'Open HR' })).toBeNull()
    fireEvent.click(screen.getAllByRole('button', { name: 'Apply for the role' })[0]!)
    expect(tab('Application form')).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('button', { name: 'Apply for the role' })).toBeNull()
    expect(screen.getByRole('img', { name: 'Open HR' })).toBeInTheDocument()
  })

  it('a second Apply under the description opens the form too', () => {
    show()
    const applies = screen.getAllByRole('button', { name: 'Apply for the role' })
    expect(applies).toHaveLength(2)
    fireEvent.click(applies[1]!)
    expect(tab('Application form')).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('button', { name: 'Apply for the role' })).toBeNull()
  })
})

it('a preview has its tag in place of the way back to the jobs', () => {
  show(true)
  expect(screen.getByText('Preview')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'View all Jobs' })).toBeNull()
  cleanup()
  show()
  expect(screen.getByRole('link', { name: 'View all Jobs' })).toHaveAttribute(
    'href',
    '/company/acme',
  )
})

it('is wider with bigger text from 1600px (not in Figma)', () => {
  const { container } = show()
  const page = container.firstElementChild
  expect(page).toHaveAttribute('data-wide-type')
  expect(page).toHaveClass('max-w-[832px]', 'min-[100rem]:max-w-[1040px]')
  const text = screen.getByText('About the job').parentElement
  expect(text).toHaveClass('text-[14px]', 'min-[100rem]:text-[16px]', 'min-[100rem]:leading-[24px]')
})

it('leaves Seniority, Experience and Skills out of the details', () => {
  render(
    <JobPageView
      slug="acme"
      company={{ name: 'Northwind Studio', about: '' }}
      job={{ ...JOB, seniority: 'Senior', experience: '5 to 10 years', skills: ['User research'] }}
    />,
  )
  expect(screen.getByText('Team')).toBeInTheDocument()
  for (const tab of ['overview', 'form']) {
    if (tab === 'form')
      fireEvent.click(screen.getAllByRole('button', { name: 'Apply for the role' })[0]!)
    expect(screen.queryByText('Seniority')).toBeNull()
    expect(screen.queryByText('Experience')).toBeNull()
    expect(screen.queryByText('Skills')).toBeNull()
    expect(screen.queryByText('User research')).toBeNull()
  }
})
