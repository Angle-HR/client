// The onboarding preview: its icons follow the theme, and the workspace row
// keeps one line of height before a name is typed.
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AppPreviewPanel } from '@/components/auth/app-preview-panel'

afterEach(cleanup)

/** Each preview icon, by file, with the colour class it is tinted with. */
function icons(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>('span[aria-hidden="true"]')]
    .filter((el) => el.style.maskImage.includes('/auth/preview/'))
    .map((el) => ({
      file: /\/auth\/preview\/([a-z-]+)\.svg/.exec(el.style.maskImage)?.[1],
      tint: el.className.match(/text-text-[a-z]+/)?.[0],
    }))
}

describe('AppPreviewPanel', () => {
  it('draws no icon as an image, since an image keeps its light-mode colour', () => {
    const { container } = render(<AppPreviewPanel workspaceName="Acme" />)
    expect(container.querySelector('img')).toBeNull()
  })

  it('tints each icon as the real sidebar does', () => {
    const { container } = render(<AppPreviewPanel workspaceName="Acme" />)
    expect(icons(container)).toEqual(
      expect.arrayContaining([
        { file: 'chevron-down-sm', tint: 'text-text-secondary' },
        { file: 'sidebar', tint: 'text-text-tertiary' },
        { file: 'chevron-down', tint: 'text-text-secondary' },
        { file: 'question-mark', tint: 'text-text-tertiary' },
      ]),
    )
    expect(icons(container).every((icon) => icon.tint)).toBe(true)
    // The Interview row's icon went with its name.
    expect(icons(container).some((icon) => icon.file === 'chat-bubble')).toBe(false)
  })

  it('draws the dashboard sidebar’s rows as loading bars, with no named row', () => {
    const { container } = render(<AppPreviewPanel workspaceName="Acme" />)
    // Inbox and Schedule, then Hiring's five and Team's four.
    expect(container.querySelectorAll('.w-\\[204px\\].h-\\[27px\\]')).toHaveLength(11)
    expect(container.textContent).not.toContain('Interview')
    expect(container.textContent).toContain('Hiring')
    expect(container.textContent).toContain('Team')
  })

  it('lays Figma’s gradient behind the window, covering the panel from the bottom left', () => {
    const { container } = render(<AppPreviewPanel workspaceName="Acme" />)
    const gradient = container.querySelector<HTMLElement>('[data-preview-gradient]')!
    expect(gradient.className).toContain('bg-[url(/auth/preview/gradient.webp)]')
    expect(gradient.className).toContain('bg-cover')
    expect(gradient.className).toContain('bg-left-bottom')
    expect(gradient.className).toContain('inset-0')
    // First, so the window paints over it.
    expect(gradient.parentElement?.firstElementChild).toBe(gradient)
  })

  it('keeps the name one line tall while it is empty, so typing does not shift the row', () => {
    for (const workspaceName of ['', 'Acme']) {
      const { container, unmount } = render(<AppPreviewPanel workspaceName={workspaceName} />)
      const name = container.querySelector('.max-w-\\[108px\\]')
      expect(name?.textContent).toBe(workspaceName)
      expect(name?.className).toContain('min-h-[1lh]')
      unmount()
    }
  })
})
