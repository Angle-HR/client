// Dialogs fade and grow in, and out again after their parent has removed them.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Modal } from '../modal/modal'
import { DIALOG_MOTION } from '../shared/use-dialog-motion'

interface Played {
  el: Element
  keyframes: Record<string, number[]>
  duration: number
  finish: () => void
}

let played: Played[] = []
let reduced = false

beforeEach(() => {
  played = []
  reduced = false
  // jsdom has no Web Animations.
  Element.prototype.animate = function (this: Element, keyframes, timing) {
    const animation = { onfinish: null as (() => void) | null }
    played.push({
      el: this,
      keyframes: keyframes as unknown as Record<string, number[]>,
      duration: (timing as KeyframeAnimationOptions).duration as number,
      finish: () => animation.onfinish?.(),
    })
    return animation as unknown as Animation
  }
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
})

afterEach(async () => {
  cleanup()
  await Promise.resolve()
  // @ts-expect-error back to jsdom, which has none
  delete Element.prototype.animate
  vi.unstubAllGlobals()
  document.querySelectorAll('[data-leaving]').forEach((el) => el.remove())
})

const dialog = (title: string) => (
  <Modal key={title} open title={title} onClose={() => {}}>
    <input aria-label="Name" />
  </Modal>
)
const leaving = () => document.querySelector<HTMLElement>('[data-leaving]')
const closed = async (rerender: (ui: React.ReactNode) => void, next: React.ReactNode = null) =>
  act(async () => rerender(next))

describe('dialog motion', () => {
  it('opens: the layer fades and the dialog grows', () => {
    render(dialog('One'))
    expect(played.map((p) => p.keyframes)).toEqual([
      { opacity: [0, 1] },
      { scale: [DIALOG_MOTION.scale, 1] },
    ])
    expect(played.every((p) => p.duration === DIALOG_MOTION.open)).toBe(true)
  })

  it('closes when its parent removes it: a picture nobody can reach, then gone', async () => {
    const { rerender } = render(dialog('One'))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Typed' } })
    played = []
    await closed(rerender)
    const layer = leaving()!
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(layer.inert).toBe(true)
    expect(layer.style.pointerEvents).toBe('none')
    expect(layer.querySelector('input')!.value).toBe('Typed')
    const fade = played.find((p) => p.el === layer)!
    expect(fade.keyframes.opacity![1]).toBe(0)
    expect(fade.duration).toBe(DIALOG_MOTION.close)
    fade.finish()
    expect(leaving()).toBeNull()
  })

  it('one dialog taking the place of another swaps at once', async () => {
    const { rerender } = render(dialog('One'))
    played = []
    await closed(rerender, dialog('Two'))
    expect(screen.getByRole('dialog', { name: 'Two' })).toBeInTheDocument()
    expect(leaving()).toBeNull()
    expect(played).toEqual([])
  })

  it('a dialog over another still fades out', async () => {
    const both = (
      <>
        {dialog('Under')}
        {dialog('Over')}
      </>
    )
    const { rerender } = render(both)
    await closed(rerender, <>{dialog('Under')}</>)
    expect(leaving()).toHaveTextContent('Over')
    expect(screen.getByRole('dialog', { name: 'Under' })).toBeInTheDocument()
  })

  it('with reduced motion it only fades', async () => {
    reduced = true
    const { rerender } = render(dialog('One'))
    await closed(rerender)
    expect(played.map((p) => Object.keys(p.keyframes))).toEqual([['opacity'], ['opacity']])
  })
})
