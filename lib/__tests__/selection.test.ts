import { describe, expect, it } from 'vitest'

import { nextSelection, selectClick } from '@/lib/selection'
import { forAll, gen } from '@/lib/testing/property'

const ORDER = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const id = gen.oneOf(...ORDER)
const ticked = gen.map(gen.array(id, 7), (ids) => new Set(ids))

/** Clicks in turn: 'c' is a click on c, '+c' a Shift-click. */
function clicks(start: string, ...steps: string[]): string {
  let selected = new Set(start)
  let anchor: Parameters<typeof nextSelection>[2] = null
  for (const step of steps)
    ({ selected, anchor } = nextSelection(ORDER, selected, anchor, step.at(-1)!, step.length > 1))
  return [...selected].sort().join('')
}

describe('nextSelection', () => {
  it('a plain click toggles the target alone', () => {
    forAll(gen.tuple(ticked, id, id), ([current, first, target]) => {
      const { anchor, selected } = nextSelection(ORDER, current, null, first, false)
      const next = nextSelection(ORDER, selected, anchor, target, false).selected
      for (const x of ORDER) expect(next.has(x)).toBe(selected.has(x) !== (x === target))
    })
  })

  it('a Shift-click ticks from the last tick to the target, either way, and keeps the rest', () => {
    expect(clicks('', 'b', '+e')).toBe('bcde')
    expect(clicks('', 'e', '+b')).toBe('bcde')
    expect(clicks('g', 'b', '+d')).toBe('bcdg')
  })

  it('another Shift-click moves the end of the run: it grows, shrinks or turns round', () => {
    expect(clicks('', 'b', '+d', '+f')).toBe('bcdef')
    expect(clicks('', 'b', '+f', '+c')).toBe('bc')
    expect(clicks('', 'd', '+f', '+b')).toBe('bcd')
    // What was ticked before the run stays ticked as it shrinks past it.
    expect(clicks('e', 'b', '+f', '+c')).toBe('bce')
  })

  it('after unticking one, a Shift-click unticks the run, which can shrink too', () => {
    expect(clicks('abcdefg', 'b', '+e')).toBe('afg')
    expect(clicks('abcdefg', 'b', '+e', '+c')).toBe('adefg')
    // With everything ticked and no click yet, the first Shift-click unticks one.
    expect(clicks('abcdefg', '+c', '+e')).toBe('abfg')
  })

  it('an unticking run never swallows a click on an unticked row: that row is ticked', () => {
    expect(clicks('abcd', 'b', '+f')).toBe('acdf')
  })

  it('a Shift-click that would change nothing toggles the target, so it can always untick', () => {
    expect(clicks('', 'b', '+d', '+d')).toBe('bc')
    expect(clicks('', '+b', '+b')).toBe('')
  })

  it('always changes something', () => {
    forAll(gen.tuple(ticked, id, id, id), ([current, first, second, third]) => {
      const one = nextSelection(ORDER, current, null, first, false)
      const two = nextSelection(ORDER, one.selected, one.anchor, second, true)
      const three = nextSelection(ORDER, two.selected, two.anchor, third, true)
      expect(two.selected).not.toEqual(one.selected)
      expect(three.selected).not.toEqual(two.selected)
    })
  })

  it('toggles alone when the last click’s row has gone or changed since', () => {
    const { anchor } = nextSelection(ORDER, new Set(), null, 'b', false)
    expect([...nextSelection(['c', 'd'], new Set('b'), anchor, 'd', true).selected]).toEqual([
      'b',
      'd',
    ])
    // Unticked by something else, such as a finished bulk action.
    expect([...nextSelection(ORDER, new Set(), anchor, 'd', true).selected]).toEqual(['d'])
  })

  it('never changes the set it was given', () => {
    forAll(gen.tuple(ticked, id, id, gen.bool()), ([current, first, target, range]) => {
      const before = [...current]
      const { anchor } = nextSelection(ORDER, current, null, first, range)
      nextSelection(ORDER, current, anchor, target, range)
      expect([...current]).toEqual(before)
    })
  })
})

describe('selectClick', () => {
  const click = { shiftKey: false, metaKey: false, ctrlKey: false }
  it('Shift runs, ⌘ or Ctrl toggles one, and a plain click opens', () => {
    expect(selectClick({ ...click, shiftKey: true })).toEqual({ range: true })
    expect(selectClick({ ...click, metaKey: true })).toEqual({ range: false })
    expect(selectClick({ ...click, ctrlKey: true })).toEqual({ range: false })
    expect(selectClick(click)).toBeNull()
  })
})
