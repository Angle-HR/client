// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  keywordMatches,
  roleDates,
  spanText,
  tenure,
  tenureText,
  toParsedResume,
} from '../applications/resume'

const NOW = new Date(2026, 11, 21)

describe('parsed resume: Figma 10670:730212', () => {
  it('reads the API, dropping empty lines and bad months', () => {
    const resume = toParsedResume({
      summary: '  Hi  ',
      experience: [{ title: '', start: '2022-13', end: 'soon', highlights: ['One', ' ', ''] }],
      education: [{ school: 'College', details: ['Grade: 4.5/5'] }],
      skills: ['Figma', ''],
    })
    expect(resume.summary).toBe('Hi')
    expect(resume.experience[0]).toMatchObject({
      title: 'Role',
      start: null,
      end: null,
      highlights: ['One'],
    })
    expect(resume.education[0]).toMatchObject({ degree: 'Course', school: 'College' })
    expect(resume.skills).toEqual(['Figma'])
    expect(resume.languages).toEqual([])
  })

  it("writes a role's dates as Figma does, and a current one to Present", () => {
    const [done, current] = toParsedResume({
      experience: [
        { start: '2022-01', end: '2024-06' },
        { start: '2024-06', end: '' },
      ],
    }).experience
    expect(roleDates(done!, NOW)).toBe('Jan 2022 - Jun 2024 (2 years 5 months)')
    expect(roleDates(current!, NOW)).toBe('Jun 2024 - Present (2 years 6 months)')
  })

  it('says years and months in full by a role, and short above the roles', () => {
    expect(spanText(11)).toBe('11 months')
    expect(spanText(12)).toBe('1 year')
    expect(spanText(13)).toBe('1 year 1 month')
    expect(tenureText(11)).toBe('0 yrs 11 mos')
    expect(tenureText(32)).toBe('2 yrs 8 mos')
    expect(tenureText(13)).toBe('1 yr 1 mo')
  })

  it('averages the roles, finds the current one, and counts overlap once', () => {
    const { experience } = toParsedResume({
      experience: [
        { start: '2025-12', end: '' },
        { start: '2025-06', end: '2026-06' },
        { start: '2020-01', end: '2021-01' },
      ],
    })
    // 12, 12 and 12 months; Jun 2025 to now is 18 months, plus 2020's 12.
    expect(tenure(experience, NOW)).toEqual({ average: 12, current: 12, total: 30 })
    expect(tenure([], NOW)).toEqual({ average: 0, current: null, total: 0 })
  })

  it('matches skills to the job keywords, ignoring case and spaces', () => {
    const { matched, count } = keywordMatches(
      ['User  research', 'Figma', 'figma', 'SQL'],
      ['user research', 'Figma', 'Prototyping'],
    )
    expect([...matched]).toEqual(['User  research', 'Figma', 'figma'])
    expect(count).toBe(2)
  })
})
