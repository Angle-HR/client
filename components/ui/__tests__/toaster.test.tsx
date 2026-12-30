import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { TIME_BEFORE_UNMOUNT, Toaster, type ToastEntry } from '@/components/ui/banner/toaster'

// Sonner's motion for our banners (the user's call, 20 Dec; not in Figma).

beforeEach(() => {
  vi.useFakeTimers()
  Element.prototype.setPointerCapture = () => {}
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const entry = (key: number, text: string, position: ToastEntry['position'] = 'bottom-right') => ({
  key,
  position,
  content: (
    <p>
      {text}
      <button type="button">Undo</button>
    </p>
  ),
})

const box = (text: string) => screen.getByText(text).closest<HTMLElement>('[data-toast]')!

describe('Toaster: Sonner’s motion', () => {
  it('slides in from its own edge over 400ms ease', () => {
    render(<Toaster toast={entry(1, 'Saved')} onDismiss={() => {}} />)
    expect(box('Saved')).toHaveAttribute('data-toast', 'shown')
    expect(box('Saved')).toHaveClass(
      'transition-[translate,opacity]',
      'ease-[ease]',
      'duration-400',
      'starting:translate-y-full',
      'starting:opacity-0',
    )
    cleanup()
    render(<Toaster toast={entry(1, 'Moved', 'top-center')} onDismiss={() => {}} />)
    expect(box('Moved')).toHaveClass('starting:-translate-y-full')
  })

  it('leaves the way it came, and is gone after 200ms', () => {
    const { rerender } = render(<Toaster toast={entry(1, 'Saved')} onDismiss={() => {}} />)
    rerender(<Toaster toast={null} onDismiss={() => {}} />)
    expect(box('Saved')).toHaveAttribute('data-toast', 'leaving')
    expect(box('Saved')).toHaveClass('translate-y-full', 'opacity-0')
    // Leaving, it can't be clicked or read out again.
    expect(box('Saved').parentElement).toHaveAttribute('inert')
    expect(box('Saved').parentElement).toHaveAttribute('aria-hidden', 'true')
    act(() => vi.advanceTimersByTime(TIME_BEFORE_UNMOUNT))
    expect(screen.queryByText('Saved')).toBeNull()
  })

  it('a new toast in the same place sinks the old one behind it', () => {
    const { rerender } = render(<Toaster toast={entry(1, 'Saved')} onDismiss={() => {}} />)
    rerender(<Toaster toast={entry(2, 'Deleted')} onDismiss={() => {}} />)
    expect(box('Saved')).toHaveAttribute('data-toast', 'replaced')
    expect(box('Saved')).toHaveClass('translate-y-[40%]', 'opacity-0', 'duration-[500ms,200ms]')
    expect(box('Deleted')).toHaveAttribute('data-toast', 'shown')
    // Elsewhere on the page, the old one leaves by its own edge.
    rerender(<Toaster toast={entry(3, 'Undone', 'top-center')} onDismiss={() => {}} />)
    expect(box('Deleted')).toHaveAttribute('data-toast', 'leaving')
  })

  it('the same key changes the toast in place', () => {
    const { rerender } = render(<Toaster toast={entry(1, 'Exporting')} onDismiss={() => {}} />)
    const before = box('Exporting')
    rerender(<Toaster toast={entry(1, 'Exported')} onDismiss={() => {}} />)
    expect(box('Exported')).toBe(before)
    expect(screen.queryByText('Exporting')).toBeNull()
  })
})

function swipe(el: HTMLElement, dx: number, dy: number, ms: number) {
  fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
  fireEvent.pointerMove(el, { pointerId: 1, clientX: 100 + dx / 2, clientY: 100 + dy / 2 })
  fireEvent.pointerMove(el, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy })
  vi.advanceTimersByTime(ms)
  fireEvent.pointerUp(el, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy })
}

describe('Toaster: swipe to dismiss', () => {
  it('past 45px toward its edge dismisses, leaving from where it was let go', () => {
    const onDismiss = vi.fn()
    render(<Toaster toast={entry(1, 'Saved')} onDismiss={onDismiss} />)
    swipe(box('Saved'), 0, 60, 1000)
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(box('Saved').style.translate).toBe('0px calc(60px + 100%)')
    expect(box('Saved').style.opacity).toBe('0')
  })

  it('a quick flick dismisses short of 45px; a slow short drag goes back', () => {
    const onDismiss = vi.fn()
    render(<Toaster toast={entry(1, 'Saved')} onDismiss={onDismiss} />)
    swipe(box('Saved'), 20, 0, 100)
    expect(onDismiss).toHaveBeenCalledTimes(1)
    cleanup()
    onDismiss.mockClear()
    render(<Toaster toast={entry(1, 'Moved')} onDismiss={onDismiss} />)
    swipe(box('Moved'), 0, 20, 1000)
    expect(onDismiss).not.toHaveBeenCalled()
    expect(box('Moved').style.translate).toBe('')
  })

  it('a top toast only goes up; down it moves with resistance and comes back', () => {
    const onDismiss = vi.fn()
    render(<Toaster toast={entry(1, 'Moved', 'top-center')} onDismiss={onDismiss} />)
    const el = box('Moved')
    fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(el, { pointerId: 1, clientX: 100, clientY: 140 })
    // 40px down moves it 40 / (1.5 + 40 / 20) ≈ 11.4px.
    expect(parseFloat(el.style.translate.split(' ')[1]!)).toBeCloseTo(11.43, 1)
    vi.advanceTimersByTime(50)
    fireEvent.pointerUp(el, { pointerId: 1 })
    expect(onDismiss).not.toHaveBeenCalled()
    swipe(el, 0, -60, 1000)
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('its buttons keep their clicks', () => {
    const onDismiss = vi.fn()
    render(<Toaster toast={entry(1, 'Saved')} onDismiss={onDismiss} />)
    swipe(screen.getByRole('button', { name: 'Undo' }), 0, 80, 1000)
    expect(onDismiss).not.toHaveBeenCalled()
  })
})

describe('Toaster: a pile of toasts (Sonner’s stack)', () => {
  const outer = (text: string) => box(text).parentElement!

  it('keeps every toast, the newest in front and the rest smaller behind it', () => {
    render(
      <Toaster
        toasts={[entry(1, 'One'), entry(2, 'Two'), entry(3, 'Three'), entry(4, 'Four')]}
        onDismiss={() => {}}
      />,
    )
    for (const text of ['One', 'Two', 'Three', 'Four']) expect(screen.getByText(text)).toBeTruthy()
    expect(outer('Four').style.transform).toBe('')
    expect(outer('Three').style.transform).toContain('scale(0.95)')
    expect(outer('Two').style.transform).toContain('scale(0.9)')
    expect(Number(outer('Four').style.zIndex)).toBeGreaterThan(Number(outer('Three').style.zIndex))
    // Three are shown; the oldest waits out of sight.
    expect(outer('One').style.opacity).toBe('0')
  })

  // Clipped at its very edge, its shadow showed as square grey corners.
  it('the clip leaves room round each toast for its shadow', () => {
    render(<Toaster toasts={[entry(1, 'One'), entry(2, 'Two')]} onDismiss={() => {}} />)
    expect(outer('Two').style.clipPath).toBe('inset(-32px -32px -32px -32px)')
    expect(outer('One').style.clipPath).toBe('inset(-32px -32px 0px -32px)')
  })

  it('fans out under the pointer and tells its owner', () => {
    const onExpandedChange = vi.fn()
    render(
      <Toaster
        toasts={[entry(1, 'One'), entry(2, 'Two')]}
        onDismiss={() => {}}
        onExpandedChange={onExpandedChange}
      />,
    )
    fireEvent.pointerEnter(outer('Two'))
    expect(outer('One').style.transform).not.toContain('scale')
    expect(onExpandedChange).toHaveBeenLastCalledWith(true)
    fireEvent.pointerLeave(outer('Two'))
    expect(outer('One').style.transform).toContain('scale(0.95)')
    expect(onExpandedChange).toHaveBeenLastCalledWith(false)
  })

  it('a toast taken out of the pile leaves by its edge', () => {
    const { rerender } = render(
      <Toaster toasts={[entry(1, 'One'), entry(2, 'Two')]} onDismiss={() => {}} />,
    )
    rerender(<Toaster toasts={[entry(2, 'Two')]} onDismiss={() => {}} />)
    expect(box('One')).toHaveAttribute('data-toast', 'leaving')
    expect(box('Two')).toHaveAttribute('data-toast', 'shown')
  })
})
