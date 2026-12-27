// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { previewJobFrom } from '../jobs/application-preview'

import type { ApiJobView } from '../jobs/api-types'

const view: ApiJobView = {
  id: 'job-1',
  title: 'Experienced Product Designer',
  department_name: 'Design',
  employment_type: 'full_time',
  workplace_type: 'hybrid',
  location_mode: 'specific_area',
  location_text: 'San Francisco, California',
  description_sections: { role: '<p>Own the design system.</p>' },
}

describe('previewJobFrom', () => {
  it('maps the job summary to the labels the preview shows', () => {
    expect(previewJobFrom(view, 'Revolut')).toEqual({
      title: 'Experienced Product Designer',
      companyName: 'Revolut',
      location: 'San Francisco, California',
      workplace: 'Hybrid',
      employmentType: 'Full-time',
      team: 'Design',
      pay: '',
      seniority: '',
      experience: '',
      skills: '',
      descriptionHtml: '<p>Own the design system.</p>',
    })
  })

  it('reads the role description whether it is a string or an html object', () => {
    const asObject = previewJobFrom(
      { ...view, description_sections: { role: { html: '<p>Hi</p>' } } },
      '',
    )
    expect(asObject.descriptionHtml).toBe('<p>Hi</p>')
  })

  it('reads pay, seniority, experience and skills', () => {
    const job = previewJobFrom(
      {
        ...view,
        pay: {
          type: 'range',
          currency: 'GBP',
          period: 'year',
          min: 4000000,
          max: 5000000,
          visible: true,
        },
        seniority_level_id: 's1',
        experience_range_id: 'e1',
        skills: [{ skill_id: 'k1', name: 'Figma' }, { custom_label: 'Research' }],
      },
      '',
      {
        catalog: {
          seniority_levels: [{ id: 's1', name: 'Senior' }],
          experience_ranges: [{ id: 'e1', name: '3-5 years' }],
        },
      },
    )
    expect(job.pay).toMatch(/^GBP 40,000 - 50,000 per year$/)
    expect([job.seniority, job.experience, job.skills]).toEqual([
      'Senior',
      '3-5 years',
      'Figma, Research',
    ])
  })

  it('leaves out the location and pay the job hides from candidates', () => {
    const job = previewJobFrom(
      {
        ...view,
        show_on_career_page: false,
        pay: {
          type: 'exact',
          currency: 'GBP',
          period: 'year',
          min: 4000000,
          max: null,
          visible: false,
        },
      },
      '',
    )
    expect([job.location, job.pay]).toEqual(['', ''])
  })

  it('shows Anywhere when the job can be done from anywhere', () => {
    const job = previewJobFrom({ ...view, location_mode: 'anywhere', location_text: '' }, '')
    expect(job.location).toBe('Anywhere')
  })

  it('leaves the workplace and employment type empty when the view has none', () => {
    const job = previewJobFrom(
      { ...view, workplace_type: undefined, employment_type: undefined },
      '',
    )
    expect(job.workplace).toBe('')
    expect(job.employmentType).toBe('')
  })
})
