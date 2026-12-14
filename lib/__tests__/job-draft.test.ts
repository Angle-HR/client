// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { EMPTY_DRAFT, formatAmount, validateDraft, validateTeamName } from '../jobs/draft'

const today = new Date(2026, 9, 7)

describe('lawful basis', () => {
  const base = { ...EMPTY_DRAFT, title: 'Designer', team: 'Design' }

  it('starts as contract and passes', () => {
    expect(EMPTY_DRAFT.lawfulBasis).toBe('contract')
    expect(validateDraft(base, today).lawfulBasis).toBeUndefined()
  })

  it('asks for one when missing or unknown', () => {
    expect(validateDraft({ ...base, lawfulBasis: '' }, today).lawfulBasis).toBe(
      'Choose a lawful basis.',
    )
    expect(validateDraft({ ...base, lawfulBasis: 'vibes' as never }, today).lawfulBasis).toMatch(
      /listed/,
    )
  })

  it('needs an assessment reference for legitimate interests', () => {
    const li = { ...base, lawfulBasis: 'legitimate_interests' as const }
    expect(validateDraft(li, today).liaReference).toMatch(/reference/)
    expect(validateDraft({ ...li, liaReference: 'LIA-1' }, today).liaReference).toBeUndefined()
    expect(validateDraft({ ...li, liaReference: 'x'.repeat(501) }, today).liaReference).toMatch(
      /500/,
    )
  })
})

describe('validateDraft', () => {
  it('requires a title and a team', () => {
    expect(validateDraft(EMPTY_DRAFT, today)).toMatchObject({
      title: 'Enter a job title.',
      team: 'Choose a team or department.',
    })
  })

  it('rejects long titles and special characters', () => {
    expect(validateDraft({ ...EMPTY_DRAFT, title: 'x'.repeat(71) }, today).title).toMatch(
      /70 characters/,
    )
    expect(validateDraft({ ...EMPTY_DRAFT, title: 'Designer ★' }, today).title).toMatch(
      /special characters/,
    )
    expect(
      validateDraft({ ...EMPTY_DRAFT, title: 'UX/UI Designer (Senior)' }, today).title,
    ).toBeUndefined()
  })

  it('only checks the closing date once something is typed', () => {
    const base = { ...EMPTY_DRAFT, title: 'Designer', team: 'Design' }
    expect(validateDraft(base, today).closingDate).toBeUndefined()
    expect(
      validateDraft({ ...base, closingDate: { day: '1', month: '1', year: '2020' } }, today)
        .closingDate,
    ).toBeDefined()
  })

  it('flags a pay range that runs backwards', () => {
    const draft = {
      ...EMPTY_DRAFT,
      title: 'Designer',
      team: 'Design',
      payMin: '49,000',
      payMax: '39,000',
    }
    expect(validateDraft(draft, today).pay).toBeDefined()
    expect(validateDraft({ ...draft, payMin: '39,000', payMax: '49,000' }, today)).toEqual({})
  })
})

describe('formatAmount', () => {
  it('groups thousands and drops non-digits', () => {
    expect(formatAmount('39000')).toBe('39,000')
    expect(formatAmount('£1,2a50')).toBe('1,250')
    expect(formatAmount('abc')).toBe('')
  })
})

describe('validateTeamName', () => {
  const existing = ['Engineering', 'People/HR']

  it('accepts a new, plainly named team', () => {
    expect(validateTeamName(' Lola ', existing)).toBeNull()
    expect(validateTeamName('R&D / Labs', existing)).toBeNull()
  })

  it('refuses an empty name, special characters and duplicates', () => {
    expect(validateTeamName('  ', existing)).toBe('Enter a team name.')
    expect(validateTeamName('Lola!', existing)).toBe(
      'Remove special characters from the team name.',
    )
    expect(validateTeamName('engineering', existing)).toBe('A team with this name already exists.')
  })
})
