import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SignatureEditor } from '@/components/applications/signatures/signature-editor'
import { PlainJobPage } from '@/components/careers/plain-job-page'
import { JobPageView } from '@/components/careers/public-job-page'
import { ApplicationPreview } from '@/components/jobs/create/application-preview'
import { TextareaField } from '@/components/ui/textarea/textarea-field'

import type { ReactElement } from 'react'

const job = vi.hoisted(() => ({ html: '' }))
const JOB_FIXTURE = vi.hoisted(() => ({
  company: { name: 'Acme', about: '' },
  job: {
    id: 'pub1',
    title: 'Lead',
    team: 'Design',
    workplace: 'Remote' as const,
    employmentType: 'Full time' as const,
    questions: [],
    placeholders: {},
    descriptionHtml: '',
  },
}))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/queries', async (original) => ({
  ...(await original<typeof import('@/lib/queries')>()),
  usePublicJob: () => ({
    data: { ...JOB_FIXTURE, job: { ...JOB_FIXTURE.job, descriptionHtml: job.html } },
    isPending: false,
    isError: false,
  }),
}))

const ATTACK =
  '<p onclick="steal()">Lead the <b>team</b></p><img src="x" onerror="steal()">' +
  '<script>steal()</script><iframe src="https://evil.test"></iframe>' +
  '<a href="javascript:steal()">Apply</a><form action="https://evil.test"><input name="password"></form>'

const PLACES: Record<string, (html: string) => ReactElement> = {
  'the public job page (/j)': (html) => {
    job.html = html
    return <PlainJobPage publicId="pub1" />
  },
  'the company job page and the job preview': (html) => (
    <QueryClientProvider client={new QueryClient()}>
      <JobPageView
        slug="acme"
        company={JOB_FIXTURE.company}
        job={{ ...JOB_FIXTURE.job, questions: [], descriptionHtml: html }}
      />
    </QueryClientProvider>
  ),
  'the phone preview': (html) => (
    <ApplicationPreview
      job={{
        title: 'Lead',
        companyName: 'Acme',
        location: '',
        workplace: '',
        employmentType: '',
        team: '',
        pay: '',
        seniority: '',
        experience: '',
        skills: '',
        descriptionHtml: html,
      }}
      questions={[]}
      tab="overview"
      onTabChange={() => undefined}
    />
  ),
  'the editor, opening a saved job': (html) => (
    <TextareaField richText aria-label="Description" value={html} onValueChange={() => undefined} />
  ),
  'the editor, with a starting text': (html) => (
    <TextareaField richText aria-label="Description" defaultValue={html} />
  ),
}

afterEach(cleanup)

describe.each(Object.entries(PLACES))('a job description on %s', (_, show) => {
  it('keeps the text and its formatting', () => {
    const { container } = render(show(ATTACK))
    expect(container.textContent).toContain('Lead the team')
    expect([...container.querySelectorAll('b')].map((b) => b.textContent)).toContain('team')
  })

  it('has nothing in it that can run, load or send', () => {
    const { container } = render(show(ATTACK))
    expect(container.innerHTML).not.toMatch(/steal|evil\.test|onerror|onclick/)
    expect(container.querySelector('script, iframe, form[action], input[name=password]')).toBeNull()
  })
})

it('the editor cleans a value set later, such as a template', () => {
  const field = (value: string) => (
    <TextareaField
      richText
      aria-label="Description"
      value={value}
      onValueChange={() => undefined}
    />
  )
  const { container, rerender } = render(field('<p>First</p>'))
  rerender(field(ATTACK))
  expect(container.textContent).toContain('Lead the team')
  expect(container.innerHTML).not.toMatch(/steal|evil\.test/)
})

it('the signature editor keeps a picture, and removes what can run', () => {
  const picture = 'data:image/png;base64,iVBORw0KGgo='
  const { container } = render(
    <SignatureEditor
      html={`<p><img src="${picture}" alt="Logo" onerror="steal()"></p>${ATTACK}`}
      onChange={() => undefined}
      onError={() => undefined}
    />,
  )
  expect(container.querySelector('[role=textbox] img')?.getAttribute('src')).toBe(picture)
  expect(container.innerHTML).not.toMatch(/steal|evil\.test|onerror|onclick/)
})
