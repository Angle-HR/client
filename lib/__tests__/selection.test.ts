import { describe, expect, it } from 'vitest'

import { nextSelection } from '@/lib/selection'
import { forAll, gen } from '@/lib/testing/property'

const ORDER = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const id = gen.oneOf(...ORDER)
const ticked = gen.map(gen.array(id, 7), (ids) => new Set(ids))
const anchor = gen.frequency<string | null>([1, gen.constant(null)], [4, id])

describe('nextSelection', () => {
  it('a plain click toggles the target alone', () => {
    forAll(gen.tuple(ticked, anchor, id), ([current, from, target]) => {
      const next = nextSelection(ORDER, current, from, target, false)
      expect(next.has(target)).toBe(!current.has(target))
      for (const other of ORDER.filter((x) => x !== target)) {
        expect(next.has(other)).toBe(current.has(other))
      }
    })
  })

  it('a Shift-click ticks everything from the anchor to the target, and keeps the rest', () => {
    forAll(gen.tuple(ticked, id, id), ([current, from, target]) => {
      const next = nextSelection(ORDER, current, from, target, true)
      const [lo, hi] = [ORDER.indexOf(from), ORDER.indexOf(target)].sort((x, y) => x - y)
      ORDER.forEach((x, i) => {
        if (i >= lo! && i <= hi!) expect(next.has(x)).toBe(true)
        else expect(next.has(x)).toBe(current.has(x))
      })
    })
  })

  it('a Shift-click with no anchor, or one no longer on screen, toggles like a plain click', () => {
    forAll(gen.tuple(ticked, id, gen.bool()), ([current, target, gone]) => {
      const from = gone ? 'not-on-screen' : null
      expect(nextSelection(ORDER, current, from, target, true)).toEqual(
        nextSelection(ORDER, current, null, target, false),
      )
    })
  })

  it('never changes the set it was given', () => {
    forAll(gen.tuple(ticked, anchor, id, gen.bool()), ([current, from, target, range]) => {
      const before = [...current]
      nextSelection(ORDER, current, from, target, range)
      expect([...current]).toEqual(before)
    })
  })

  it('runs either way: up the list as well as down', () => {
    expect([...nextSelection(ORDER, new Set(['e']), 'e', 'b', true)].sort()).toEqual([
      'b',
      'c',
      'd',
      'e',
    ])
    expect([...nextSelection(ORDER, new Set(['b']), 'b', 'e', true)].sort()).toEqual([
      'b',
      'c',
      'd',
      'e',
    ])
  })
})
