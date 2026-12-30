import { describe, expect, it } from 'vitest'

import { copyTitle } from '@/lib/jobs/actions'

describe("copyTitle (the user's call, 29 Dec)", () => {
  it('adds - copy, then - copy(1), - copy(2)…', () => {
    expect(copyTitle('Designer', ['Designer'])).toBe('Designer - copy')
    expect(copyTitle('Designer', ['Designer', 'Designer - copy'])).toBe('Designer - copy(1)')
    expect(copyTitle('Designer', ['Designer', 'Designer - copy', 'Designer - copy(1)'])).toBe(
      'Designer - copy(2)',
    )
  })

  it('counts a copy of a copy from the original', () => {
    expect(copyTitle('Designer - copy', ['Designer', 'Designer - copy'])).toBe('Designer - copy(1)')
    expect(copyTitle('Designer - copy(3)', ['Designer - copy(3)'])).toBe('Designer - copy')
  })
})
