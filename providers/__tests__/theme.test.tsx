import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NO_TRANSITIONS_CSS } from '@/lib/theme'

import { ThemeProvider, useTheme } from '../theme'

function Switch(): React.ReactElement {
  const { theme, setTheme } = useTheme()
  return (
    <>
      <span data-testid="theme">{theme}</span>
      <button onClick={() => setTheme('dark')}>Dark</button>
      <button onClick={() => setTheme('system')}>System</button>
    </>
  )
}

/** A stand-in for the OS dark-mode setting that tests can flip. */
function fakeColourScheme(): { flip: () => void } {
  const query = new EventTarget()
  vi.stubGlobal('matchMedia', () =>
    Object.assign(query, { matches: false, media: '(prefers-color-scheme: dark)' }),
  )
  return { flip: () => query.dispatchEvent(new Event('change')) }
}

describe('ThemeProvider', () => {
  let frames: FrameRequestCallback[] = []
  const paint = (): void => {
    for (let i = 0; i < 2; i++) {
      const due = frames
      frames = []
      due.forEach((callback) => callback(0))
    }
  }
  const blocked = (): boolean =>
    [...document.head.querySelectorAll('style')].some((s) => s.textContent === NO_TRANSITIONS_CSS)

  beforeEach(() => {
    frames = []
    window.localStorage.clear()
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    )
  })
  afterEach(() => {
    cleanup()
    paint()
    vi.unstubAllGlobals()
    document.documentElement.removeAttribute('data-theme')
  })

  it('switches to dark with transitions stopped, then turns them back on', () => {
    render(
      <ThemeProvider>
        <Switch />
      </ThemeProvider>,
    )
    fireEvent.click(screen.getByText('Dark'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(blocked()).toBe(true)
    paint()
    expect(blocked()).toBe(false)
  })

  it('stops transitions when the OS switches the palette on "system", and only then', () => {
    const os = fakeColourScheme()
    render(
      <ThemeProvider>
        <Switch />
      </ThemeProvider>,
    )
    expect(screen.getByTestId('theme')).toHaveTextContent('system')
    act(() => os.flip())
    expect(blocked()).toBe(true)
    paint()

    // A chosen theme ignores the OS, so its changes need no stopping.
    fireEvent.click(screen.getByText('Dark'))
    paint()
    act(() => os.flip())
    expect(blocked()).toBe(false)
  })
})
