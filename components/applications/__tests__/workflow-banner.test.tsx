import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { WorkflowBanner } from '../candidates-header'

describe('Workflow banner', () => {
  const banner = (): HTMLElement =>
    screen
      .getByText('Automate Applicant review with Workflow')
      .closest('div.relative') as HTMLElement

  it("keeps Figma's light-blue gradient in light mode and drops the fill in dark", () => {
    render(<WorkflowBanner />)
    const classes = banner().className.split(/\s+/)
    expect(classes).toEqual(
      expect.arrayContaining(['bg-linear-to-l', 'from-blue-13', 'to-blue-14', 'dark:bg-none']),
    )
    // The outline stays in both modes.
    expect(classes).toContain('border-border-transparent-light')
  })

  it("defines dark: by the app's theme choice, not only the device setting", () => {
    const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
    const variant = css.slice(css.indexOf('@custom-variant dark'))
    expect(variant).toContain('[data-theme="dark"]')
    expect(variant).toContain('@media (prefers-color-scheme: dark)')
    // On "System theme" the page and everything in it follow the device.
    expect(variant).toContain(
      '&:where(:root:not([data-theme="light"]), :root:not([data-theme="light"]) *)',
    )
  })
})

describe('Workflow banner on a narrow screen', () => {
  it('lets its text wrap, after the buttons have dropped below it', () => {
    render(<WorkflowBanner />)
    const text = screen.getByText(/^Approve or Disqualified/).parentElement as HTMLElement
    const classes = text.className.split(/\s+/)
    // As wide as its one line to start with, so the buttons wrap first…
    expect(classes).toEqual(expect.arrayContaining(['flex-auto', 'min-w-0']))
    expect(classes).not.toContain('flex-1')
    // …then the lines themselves may wrap.
    expect(classes).not.toContain('whitespace-nowrap')
    for (const line of text.querySelectorAll('p')) {
      expect(line.className).toContain('text-trim-cap-lines')
    }
  })
})

// Not in Figma (the user's call, 19 Dec).
describe('Workflow banner buttons on a phone', () => {
  it('stack, each the full width, when there is under 360px for the banner', () => {
    render(<WorkflowBanner />)
    const learn = screen.getByRole('button', { name: 'Learn-more' })
    const buttons = learn.parentElement as HTMLElement
    expect(buttons).toContainElement(screen.getByRole('button', { name: 'Create Workflow' }))
    expect(buttons.className.split(/\s+/)).toEqual(
      expect.arrayContaining([
        '@max-[360px]:flex-col',
        '@max-[360px]:items-stretch',
        '@max-[360px]:w-full',
      ]),
    )
    // Measured on a box as wide as the banner may grow, not on the banner,
    // which still hugs its text (a container can't take its width from its content).
    const banner = buttons.parentElement as HTMLElement
    expect(banner.className).toContain('w-fit')
    expect(banner.className).not.toContain('@container')
    expect(banner.parentElement!.className.split(/\s+/)).toContain('@container')
  })
})
