// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  VARIABLES,
  fillKnownVariables,
  fillVariables,
  variableDef,
  variableProblems,
  variableStatus,
  variableText,
  variableToken,
  variableTokens,
  variableTooltip,
} from '../applications/email-variables'

const DATA = { first_name: 'Sofia', job_title: 'Marketing Specialist', sender_name: 'Jerry' }

describe('email variables: Figma 10670:731949', () => {
  it('reads `{{key}}` and `{{key|fallback}}`, and writes them back', () => {
    const tokens = variableTokens('Hi {{first_name}}, from {{ sender_title | }} and {{x|Sir}}')
    expect(tokens.map((token) => [token.key, token.fallback])).toEqual([
      ['first_name', undefined],
      ['sender_title', ' '],
      ['x', 'Sir'],
    ])
    expect(variableToken('first_name')).toBe('{{first_name}}')
    expect(variableToken('first_name', 'Applicant')).toBe('{{first_name|Applicant}}')
    // A brace in a fallback would end the token early, so it is dropped.
    expect(variableToken('first_name', 'a}b')).toBe('{{first_name|ab}}')
  })

  it('has one state per Figma row: Resolved, Input, Missing and Invalid', () => {
    expect(variableStatus({ key: 'first_name' }, DATA)).toBe('resolved')
    expect(variableStatus({ key: 'booking_link' }, DATA)).toBe('input')
    expect(variableStatus({ key: 'sender_title' }, DATA)).toBe('missing')
    expect(variableStatus({ key: 'frist_name' }, DATA)).toBe('invalid')
    // A fallback, even an empty one ("Leave empty to omit"), resolves it.
    expect(variableStatus({ key: 'sender_title', fallback: '' }, DATA)).toBe('resolved')
    expect(variableStatus({ key: 'frist_name', fallback: 'there' }, DATA)).toBe('resolved')
    // Not one the email can't go without.
    expect(variableStatus({ key: 'careers_page', fallback: '' }, DATA)).toBe('input')
    expect(variableStatus({ key: 'careers_page', fallback: ' ' }, DATA)).toBe('input')
    expect(variableProblems(['{{careers_page|}}'], {})[0]).toMatchObject({ blocks: true })
  })

  it('shows the value, then the fallback, then `{key}` as Figma draws it', () => {
    expect(variableText({ key: 'first_name' }, DATA)).toBe('Sofia')
    expect(variableText({ key: 'booking_link', fallback: 'https://cal.com/x' }, DATA)).toBe(
      'https://cal.com/x',
    )
    expect(variableText({ key: 'duration' }, DATA)).toBe('{duration}')
  })

  it("uses Figma's hover tooltips", () => {
    expect(variableTooltip({ key: 'first_name' }, DATA)).toBe('{first_name}')
    expect(variableTooltip({ key: 'duration' }, DATA)).toBe('Add input')
    expect(variableTooltip({ key: 'sender_title' }, DATA)).toBe('Data missing')
    expect(variableTooltip({ key: 'Role_ttitle' }, DATA)).toBe('Invalid Variable')
  })

  it('takes the API’s own placeholder names as the same variables', () => {
    expect(variableDef('candidate_name')?.key).toBe('full_name')
    expect(variableStatus({ key: 'candidate_name' }, { full_name: 'Sofia Martinez' })).toBe(
      'resolved',
    )
  })

  it('lists what needs fixing, the ones that stop sending first', () => {
    const problems = variableProblems(
      ['{{sender_title}} {{Role_ttitle}}', 'Hi {{first_name}} {{duration}} {{duration}}'],
      DATA,
    )
    expect(problems.map((problem) => [problem.key, problem.blocks])).toEqual([
      ['Role_ttitle', true],
      ['duration', true],
      ['sender_title', false],
    ])
    expect(problems[0]?.message).toBe('No “{Role_ttitle}”, add role ttitle or a fallback')
    expect(problems[2]?.message).toBe('Your job title is missing. It will be left out.')
    expect(variableProblems(['Hi {{first_name}}'], DATA)).toEqual([])
  })

  it('offers company settings where Figma does', () => {
    const [problem] = variableProblems(['{{privacy_notice_link}}'], {})
    expect(problem?.action).toEqual({
      label: 'Open company settings',
      href: '/dashboard/settings/company',
    })
  })

  it('fills every variable to send, dropping a line a left-out one leaves empty', () => {
    const body = 'Hi {{first_name}},\n\nBest,\n{{sender_name}}\n{{sender_title}}\n{{x|Applicant}}'
    expect(fillVariables(body, DATA)).toBe('Hi Sofia,\n\nBest,\nJerry\nApplicant')
  })

  it('fills only what is known in a subject, leaving the rest to fix', () => {
    expect(fillKnownVariables('{{job_title}} at {{company_name}}', DATA)).toBe(
      'Marketing Specialist at {{company_name}}',
    )
  })

  it('names each variable once, with a hint and a problem', () => {
    const keys = VARIABLES.map((def) => def.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const def of VARIABLES) {
      expect(def.hint).not.toBe('')
      expect(def.problem).not.toBe('')
    }
  })
})
