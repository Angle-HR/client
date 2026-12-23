import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ApplicationFormRoute from '@/app/dashboard/jobs/new/application/page'
import { fakeFetch, json } from '@/lib/__tests__/fake-fetch'

const JOB = '11111111-1111-4111-8111-111111111111'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/dashboard/jobs/new/application',
  useSearchParams: () => new URLSearchParams(`job=${JOB}`),
}))

/** Whether the form's request fails, as it did on the mock API before it had a route. */
let formFails = true

beforeEach(() => {
  formFails = true
  fakeFetch(async ({ url }) => {
    if (url.endsWith(`/jobs/${JOB}/application-form`)) {
      return formFails
        ? json({ error: { code: 'NOT_MOCKED', message: 'no mock' } }, 404)
        : json({
            data: {
              job_id: JOB,
              questions: [
                {
                  id: 'q1',
                  section: 'personal_information',
                  position: 0,
                  type: 'short_text',
                  label: 'Full name',
                  required: true,
                  locked: true,
                },
              ],
              declarations: [],
            },
          })
    }
    if (url.endsWith(`/jobs/${JOB}`)) {
      return json({ data: { id: JOB, title: 'Designer', status: 'draft', revision: 1 } })
    }
    if (/people|members/.test(url)) return json({ data: [] })
    return json({ data: {} })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ApplicationFormRoute />
    </QueryClientProvider>,
  )
}

describe('the application form step', () => {
  it("not in Figma: says so when the job's form can't load, instead of an empty page, and can try again", async () => {
    renderPage()
    expect(await screen.findByText("We couldn't load this job's application form.")).toBeTruthy()
    formFails = false
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect((await screen.findAllByText('Full name')).length).toBeGreaterThan(0)
    expect(screen.queryByText("We couldn't load this job's application form.")).toBeNull()
  })
})
