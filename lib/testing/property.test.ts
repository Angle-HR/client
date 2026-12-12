// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { forAll, gen, seeded } from './property'

describe('property helper', () => {
  it('passes a property that holds', () => {
    let runs = 0
    forAll(gen.int(-50, 50), (n) => {
      runs++
      expect(Math.abs(n)).toBeLessThanOrEqual(50)
    })
    expect(runs).toBe(200)
  })

  it('shrinks a failing array to the smallest counterexample', () => {
    expect(() =>
      forAll(gen.array(gen.int(0, 100), 20), (xs) => xs.every((x) => x <= 50), { runs: 500 }),
    ).toThrow('Smallest failing input: [51]')
  })

  it('shrinks failing text to the one character that breaks it', () => {
    expect(() => forAll(gen.text(30), (s) => !s.includes('@'), { runs: 500 })).toThrow(
      'Smallest failing input: "@"',
    )
  })

  it('gives the same values for the same seed', () => {
    const a = seeded(7)
    const b = seeded(7)
    expect(Array.from({ length: 5 }, a)).toEqual(Array.from({ length: 5 }, b))
  })
})
