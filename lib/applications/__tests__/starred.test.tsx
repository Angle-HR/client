import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { starKey, useStarred } from '../starred'

afterEach(() => window.localStorage.clear())

describe('starred candidates, kept in the browser', () => {
  it('stars and unstars, saved under the signed-in person', () => {
    const { result } = renderHook(() => useStarred('u1'))
    expect(result.current.ready).toBe(true)
    expect(result.current.ids.size).toBe(0)

    act(() => result.current.setStarred('a1', true))
    expect([...result.current.ids]).toEqual(['a1'])
    expect(JSON.parse(window.localStorage.getItem(starKey('u1'))!)).toEqual(['a1'])

    act(() => result.current.setStarred('a1', false))
    expect(result.current.ids.size).toBe(0)
    // Nothing left behind once the last star goes.
    expect(window.localStorage.getItem(starKey('u1'))).toBeNull()
  })

  it('keeps each person’s stars apart', () => {
    window.localStorage.setItem(starKey('u2'), JSON.stringify(['b1']))
    const { result } = renderHook(() => useStarred('u1'))
    expect(result.current.ids.has('b1')).toBe(false)
    act(() => result.current.setStarred('a1', true))
    expect(JSON.parse(window.localStorage.getItem(starKey('u2'))!)).toEqual(['b1'])
  })

  it('has nowhere to keep a star until the person is known', () => {
    const { result } = renderHook(() => useStarred(undefined))
    expect(result.current.ready).toBe(false)
    act(() => result.current.setStarred('a1', true))
    expect(window.localStorage.length).toBe(0)
  })

  it('updates every user of the hook, and follows another tab', () => {
    const one = renderHook(() => useStarred('u1'))
    const two = renderHook(() => useStarred('u1'))
    act(() => one.result.current.setStarred('a1', true))
    expect(two.result.current.ids.has('a1')).toBe(true)

    act(() => {
      window.localStorage.setItem(starKey('u1'), JSON.stringify(['a1', 'a2']))
      window.dispatchEvent(new StorageEvent('storage', { key: starKey('u1') }))
    })
    expect([...one.result.current.ids]).toEqual(['a1', 'a2'])
  })

  it('reads a broken saved value as no stars', () => {
    window.localStorage.setItem(starKey('u1'), '{not json')
    const { result } = renderHook(() => useStarred('u1'))
    expect(result.current.ids.size).toBe(0)
    window.localStorage.setItem(starKey('u1'), JSON.stringify([1, 'a1', null]))
    const again = renderHook(() => useStarred('u1'))
    expect([...again.result.current.ids]).toEqual(['a1'])
  })

  it('keeps the same set while nothing changes, so it doesn’t re-render for nothing', () => {
    window.localStorage.setItem(starKey('u1'), JSON.stringify(['a1']))
    const { result, rerender } = renderHook(() => useStarred('u1'))
    const first = result.current.ids
    rerender()
    expect(result.current.ids).toBe(first)
  })
})
