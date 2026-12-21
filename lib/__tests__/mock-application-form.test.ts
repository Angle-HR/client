// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { defaultFormQuestions } from '../../scripts/mock-api/data.mjs'
import { defaultApplicationForm, formFromApi } from '../jobs/application-form'

import type { FormQuestion } from '../jobs/application-form'

describe('the local mock API: a job application form', () => {
  it('starts with the same questions as the drawn default form', () => {
    const pick = (q: FormQuestion) => [
      q.section,
      q.type,
      q.label,
      q.required,
      q.locked,
      q.system_key ?? null,
    ]
    const fromMock = formFromApi({ questions: defaultFormQuestions() })
    expect(fromMock.questions.map(pick)).toEqual(defaultApplicationForm().questions.map(pick))
  })
})
