import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
const globals = read('app/globals.css')
const typography = read('styles/design-system/typography.css')

describe('wide screens: the dashboard text is a step bigger from 1600px (not in Figma)', () => {
  it('from 1600px, the root font size is 13/12 of the reader’s own, only with the dashboard shell on the page', () => {
    const rule = /@media \(min-width: 1600px\) \{\s*html:has\(\[data-dashboard-shell\]\) \{\s*font-size: ([\d.]+)%;/.exec(
      globals,
    )
    expect(rule).not.toBeNull()
    // 12px text becomes 13px.
    expect(Number(rule![1]) / 100).toBeCloseTo(13 / 12, 4)
  })

  it('the dashboard shell carries the marker', () => {
    expect(read('app/dashboard/layout.tsx')).toMatch(/<div data-dashboard-shell className="flex h-dvh/)
  })

  it('every text size is in rem, so all of them follow the root', () => {
    const sizes = [...typography.matchAll(/--text-size-[\d-]+:\s*([^;]+);/g)].map((m) => m[1]!.trim())
    expect(sizes.length).toBeGreaterThan(10)
    for (const size of sizes) expect(size).toMatch(/^[\d.]+rem$/)
  })

  it('the sidebar sets its text with tokens, not px, so it grows with the page', () => {
    const dir = join(process.cwd(), 'components/ui/sidebar')
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.tsx'))) {
      expect(read(`components/ui/sidebar/${file}`), file).not.toMatch(/\btext-\[[\d.]+px\]/)
    }
  })

  it('each job step’s title is Subtitle/L (21.1px) as its token, so it grows too', () => {
    for (const file of [
      'app/dashboard/jobs/new/page.tsx',
      'components/jobs/create/application-form-builder.tsx',
      'components/jobs/create/permissions-step.tsx',
      'components/jobs/create/publish-step.tsx',
    ]) {
      const source = read(file)
      expect(source, file).toContain('text-subtitle-l leading-[33.1px]')
      expect(source, file).not.toMatch(/\btext-\[[\d.]+px\]/)
    }
    expect(globals).toContain('--text-subtitle-l: var(--text-size-21-1);')
  })
})
