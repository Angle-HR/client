import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  NO_TRANSITIONS_CSS,
  THEME_INIT_SCRIPT,
  applyThemePreference,
  readThemePreference,
  withoutTransitions,
  writeThemePreference,
} from '../theme'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  }
}

describe('theme', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    vi.stubGlobal('localStorage', memoryStorage())
    Object.defineProperty(window, 'localStorage', { value: memoryStorage(), configurable: true })
    document.documentElement.removeAttribute('data-theme')
  })

  it('defaults to system and ignores junk values', () => {
    expect(readThemePreference()).toBe('system')
    window.localStorage.setItem('theme', 'purple')
    expect(readThemePreference()).toBe('system')
  })

  it('persists and applies dark and light, and clears for system', () => {
    writeThemePreference('dark')
    applyThemePreference('dark')
    expect(readThemePreference()).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    applyThemePreference('system')
    writeThemePreference('system')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(readThemePreference()).toBe('system')
  })

  it('survives storage that throws', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(blocked)
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(blocked)
    expect(readThemePreference()).toBe('system')
    expect(() => writeThemePreference('dark')).not.toThrow()
    vi.restoreAllMocks()
  })

  it('init script sets the saved theme', () => {
    window.localStorage.setItem('theme', 'dark')
    new Function(THEME_INIT_SCRIPT)()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })
})

describe('switching theme stops transitions', () => {
  let frames: FrameRequestCallback[] = []
  const nextFrame = (): void => {
    const due = frames
    frames = []
    due.forEach((callback) => callback(0))
  }
  const blockers = (): HTMLStyleElement[] =>
    [...document.head.querySelectorAll('style')].filter((s) => s.textContent === NO_TRANSITIONS_CSS)

  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    blockers().forEach((s) => s.remove())
    document.documentElement.removeAttribute('data-theme')
  })

  it('turns transitions off on every element and pseudo-element', () => {
    expect(NO_TRANSITIONS_CSS).toBe('*,*::before,*::after{transition:none!important}')
  })

  it('stops them before the palette changes, and brings them back once the new one has painted', () => {
    let blockedWhileChanging = 0
    withoutTransitions(() => {
      blockedWhileChanging = blockers().length
      applyThemePreference('dark')
    })
    expect(blockedWhileChanging).toBe(1)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    nextFrame() // the frame that paints the dark palette
    expect(blockers()).toHaveLength(1)
    nextFrame()
    expect(blockers()).toHaveLength(0)
  })

  it('finishes transitions already running, and leaves looping animations alone', () => {
    const transition = { transitionProperty: 'background-color', finish: vi.fn() }
    const shimmer = { animationName: 'shimmer', finish: vi.fn() }
    document.getAnimations = () => [transition, shimmer] as unknown as Animation[]
    try {
      withoutTransitions(() => applyThemePreference('dark'))
    } finally {
      delete (document as Partial<Document>).getAnimations
    }
    expect(transition.finish).toHaveBeenCalledOnce()
    expect(shimmer.finish).not.toHaveBeenCalled()
  })

  it('quick switches each clean up after themselves', () => {
    withoutTransitions(() => applyThemePreference('dark'))
    withoutTransitions(() => applyThemePreference('light'))
    withoutTransitions(() => applyThemePreference('dark'))
    expect(blockers()).toHaveLength(3)
    nextFrame()
    nextFrame()
    expect(blockers()).toHaveLength(0)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })
})
