import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
const globals = read('app/globals.css')
const typography = read('styles/design-system/typography.css')

describe('wide screens: the dashboard text and page spacing are a step bigger from 1600px (not in Figma)', () => {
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

  it('every spacing token is in rem and is its px name at the normal 16px root', () => {
    const tokens = [...globals.matchAll(/--spacing-([\d_]+):\s*([\d.]+)rem;/g)]
    expect(tokens.length).toBe([...globals.matchAll(/--spacing-[\d_]+:/g)].length)
    expect(tokens.length).toBeGreaterThan(20)
    for (const [, name, rem] of tokens) {
      expect(Number(rem) * 16, `--spacing-${name}`).toBeCloseTo(Number(name!.replace('_', '.')), 6)
    }
  })

  it('the job steps’ page spacing is in tokens and rem, so it grows with the text', () => {
    const details = read('app/dashboard/jobs/new/page.tsx')
    // 693px column, 40/44px gaps and padding, centred on 1023px.
    expect(details).toContain("'flex w-[43.3125rem] max-w-full flex-col gap-40 p-40 '")
    expect(details).toContain('min-[1240px]:ml-[max(0px,calc((100%_-_63.9375rem)/2))] min-[1240px]:gap-44')
    const form = read('components/jobs/create/job-details-form.tsx')
    // The tips 676px in and 277px wide; sections 24px and fields 16px apart.
    expect(form).toContain('left-[42.25rem] hidden w-[17.3125rem]')
    expect(form).toContain('style={{ top: `${top / 16}rem` }}')
    expect(form).not.toMatch(/gap-\[24px\]|items-start gap-\[16px\]|w-\[384px\]/)
    for (const step of ['application', 'permissions', 'publish']) {
      // 640px column with 40px padding.
      expect(read(`app/dashboard/jobs/new/${step}/page.tsx`), step).toMatch(
        /"w-\[40rem\] max-w-full (shrink-0 )?p-40"/,
      )
    }
    for (const file of [
      'components/jobs/create/application-form-builder.tsx',
      'components/jobs/create/permissions-step.tsx',
      'components/jobs/create/publish-step.tsx',
    ]) {
      const source = read(file)
      expect(source, file).toContain('<div className="flex flex-col gap-40">')
      expect(source, file).not.toMatch(/gap-\[(24|40)px\]/)
    }
  })
})
