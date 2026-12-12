// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { resumeRedirect } from '../use-onboarding-resume'

describe('resumeRedirect: Back to an earlier onboarding step stays put', () => {
  it('stays on the step the server says you are on', () => {
    expect(resumeRedirect('/onboarding/workspace', '/onboarding/workspace')).toBeNull()
  })

  it('lets you go back to a step you have already done', () => {
    // "Make it Yours" Back → "How will you use Open HR?"
    expect(resumeRedirect('/onboarding', '/onboarding/workspace')).toBeNull()
    // Compliance Back → "Make it Yours", and further back to the first step
    expect(resumeRedirect('/onboarding/workspace', '/onboarding/compliance')).toBeNull()
    expect(resumeRedirect('/onboarding', '/onboarding/compliance')).toBeNull()
  })

  it('still sends you forward when you skip ahead of the server', () => {
    expect(resumeRedirect('/onboarding/compliance', '/onboarding/workspace')).toBe(
      '/onboarding/workspace',
    )
    expect(resumeRedirect('/onboarding/workspace', '/onboarding')).toBe('/onboarding')
  })

  it('sends you on once onboarding is finished or at the setup screen', () => {
    expect(resumeRedirect('/onboarding', '/dashboard')).toBe('/dashboard')
    expect(resumeRedirect('/onboarding/compliance', '/onboarding/setup')).toBe('/onboarding/setup')
  })
})
