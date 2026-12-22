// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { MONTHS, formatDate, formatDateTime, formatTime } from '../dates'

describe('the app’s one date format', () => {
  it('writes a day as "07 Sep 2026", with three-letter months (never "Sept")', () => {
    expect(formatDate(new Date(2026, 8, 7))).toBe('07 Sep 2026')
    expect(MONTHS.every((month) => month.length === 3)).toBe(true)
  })

  it('reads a yyyy-mm-dd day as that day, whatever the time zone', () => {
    expect(formatDate('2026-11-01')).toBe('01 Nov 2026')
    expect(formatDate('2026-12-31')).toBe('31 Dec 2026')
  })

  it('writes times on a 24-hour clock', () => {
    expect(formatTime(new Date(2026, 11, 17, 22, 39))).toBe('22:39')
    expect(formatTime(new Date(2026, 11, 17, 9, 5))).toBe('09:05')
    expect(formatDateTime(new Date(2026, 11, 17, 0, 0))).toBe('17 Dec 2026, 00:00')
  })

  it('takes ISO timestamps in the person’s own time zone', () => {
    const at = new Date(2026, 11, 17, 22, 39)
    expect(formatDateTime(at.toISOString())).toBe('17 Dec 2026, 22:39')
  })

  it('gives nothing for something that is not a date', () => {
    expect(formatDate('')).toBe('')
    expect(formatDate('soon')).toBe('')
    expect(formatTime('2026-13-45T99:99')).toBe('')
    expect(formatDateTime(new Date(Number.NaN))).toBe('')
  })

  it('no candidate screen formats dates the US way again', () => {
    const dir = join(__dirname, '../../components/applications')
    const offenders = readdirSync(dir)
      .filter((file) => file.endsWith('.tsx'))
      .filter((file) =>
        /DateTimeFormat\('en-US'|toLocale(Date|Time)?String\(/.test(
          readFileSync(join(dir, file), 'utf8'),
        ),
      )
    expect(offenders).toEqual([])
  })
})
