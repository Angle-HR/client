// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { defaultApplicationForm } from '@/lib/jobs/application-form'
import { EMPTY_DRAFT } from '@/lib/jobs/draft'
import { parsePreviewStash, previewHref, previewPageFrom } from '@/lib/jobs/job-preview'

const company = { name: 'Revolut' }

describe('previewPageFrom', () => {
  it('asks for consent only when the lawful basis is consent', () => {
    const required = (lawfulBasis: 'consent' | 'contract') =>
      previewPageFrom({ ...EMPTY_DRAFT, lawfulBasis }, defaultApplicationForm(), company).job
        .consentRequired
    expect(required('consent')).toBe(true)
    expect(required('contract')).toBe(false)
  })

  it('asks for a country, as the careers page will, when the job is open in more than one', () => {
    const markets = (hiringArea: 'anywhere' | 'area', areas: string[] = []) =>
      previewPageFrom({ ...EMPTY_DRAFT, hiringArea, areas }, defaultApplicationForm(), company).job
        .markets
    expect(markets('anywhere')).toEqual([])
    expect(markets('area', ['Berlin, Germany'])).toEqual(['EU'])
    expect(markets('area', ['London, UK'])).toEqual(['UK'])
    expect(markets('area')).toBeUndefined()
  })

  it('fills the careers page from the flow', () => {
    const form = defaultApplicationForm()
    const page = previewPageFrom(
      {
        ...EMPTY_DRAFT,
        title: 'Experienced Product Designer',
        team: 'Design',
        hiringArea: 'area',
        areas: ['San Francisco, California'],
        workplace: 'On-site',
        employmentType: 'Full-time',
        description: '<p>Hi</p>',
      },
      form,
      company,
    )
    expect(page.company.name).toBe('Revolut')
    expect(page.job).toMatchObject({
      title: 'Experienced Product Designer',
      team: 'Design',
      location: 'San Francisco, California',
      workplace: 'On-site',
      employmentType: 'Full time',
      descriptionHtml: '<section><p>Hi</p></section>',
    })
    expect(page.job.questions).toBe(form.questions)
  })

  it('leaves out what is not chosen, hidden, or empty', () => {
    const page = previewPageFrom(
      {
        ...EMPTY_DRAFT,
        showLocationOnCareerPage: false,
        showPayOnCareerPage: false,
        payMin: '50000',
        currency: 'GBP',
      },
      defaultApplicationForm(),
      company,
    )
    expect(page.job.location).toBeUndefined()
    expect(page.job.workplace).toBe('')
    expect(page.job.employmentType).toBe('')
    expect(page.job.descriptionHtml).toBe('')
    // Pay shows only when the employer shows it on the careers page.
    expect(page.job.pay).toBeUndefined()
  })

  it('writes pay as the careers page does', () => {
    const page = previewPageFrom(
      {
        ...EMPTY_DRAFT,
        showPayOnCareerPage: true,
        currency: 'GBP',
        payType: 'range',
        payMin: '50000',
        payMax: '70000',
        payPeriod: 'annually',
      },
      defaultApplicationForm(),
      company,
    )
    expect(page.job.pay).toBe('GBP 50,000 - 70,000 per year')
  })
})

describe('preview hand-over', () => {
  it('links to the saved job, or to the unsaved preview', () => {
    expect(previewHref(null)).toBe('/job-preview')
    expect(previewHref('0b0f6a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b')).toMatch(/^\/job-preview\?job=/)
  })

  it('reads a broken or missing hand-over as nothing', () => {
    expect(parsePreviewStash(null)).toEqual({})
    expect(parsePreviewStash('{oops')).toEqual({})
  })
})
