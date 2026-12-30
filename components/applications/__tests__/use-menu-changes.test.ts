import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useMenuChanges } from '@/components/applications/use-menu-changes'

const A = { id: 'a' }
const B = { id: 'b' }

function setup(open = true) {
  const report = vi.fn()
  const view = renderHook(
    (props: { open: boolean; owner: string }) => useMenuChanges(props.open, props.owner, report),
    { initialProps: { open, owner: 'anna' } },
  )
  return { report, ...view }
}

describe('useMenuChanges', () => {
  it('waits for the saves still on their way when the menu closes, then reports once', async () => {
    const { report, result, rerender } = setup()
    const save = Promise.withResolvers<void>()
    result.current(A, true, Promise.resolve())
    result.current(B, false, save.promise)
    rerender({ open: false, owner: 'anna' })
    await act(async () => {})
    expect(report).not.toHaveBeenCalled()
    await act(async () => save.resolve())
    expect(report.mock.calls).toEqual([
      [
        [
          { item: A, on: true },
          { item: B, on: false },
        ],
      ],
    ])
  })

  it('leaves out a save that failed', async () => {
    const { report, result, rerender } = setup()
    result.current(A, true, Promise.reject(new Error('no')))
    result.current(B, true, Promise.resolve())
    rerender({ open: false, owner: 'anna' })
    await act(async () => {})
    expect(report.mock.calls).toEqual([[[{ item: B, on: true }]]])
  })

  it('reports at once with the menu shut', () => {
    const { report, result } = setup(false)
    result.current(A, false)
    expect(report).toHaveBeenCalledWith([{ item: A, on: false }])
  })

  it('reports one candidate’s changes when the next one’s menu takes over, or it goes', () => {
    const { report, result, rerender, unmount } = setup()
    result.current(A, true)
    rerender({ open: true, owner: 'ben' })
    expect(report).toHaveBeenLastCalledWith([{ item: A, on: true }])
    result.current(B, true)
    unmount()
    expect(report).toHaveBeenLastCalledWith([{ item: B, on: true }])
  })
})
