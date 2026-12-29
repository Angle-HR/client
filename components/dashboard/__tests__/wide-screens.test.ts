// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')
const globals = read('app/globals.css')
const typography = read('styles/design-system/typography.css')
/** The @theme block, where the tokens are defined. */
const theme = globals.slice(
  globals.indexOf('@theme'),
  globals.indexOf('\n}\n', globals.indexOf('@theme')),
)

describe('wide screens: the dashboard text and page spacing are a step bigger from 1600px (not in Figma)', () => {
  it('from 1600px, the root font size is 13/12 of the reader’s own, only with the dashboard shell or the public job page', () => {
    const rule =
      /@media \(min-width: 1600px\) \{\s*html:has\(\[data-dashboard-shell\], \[data-wide-type\]\) \{\s*font-size: ([\d.]+)%;/.exec(
        globals,
      )
    expect(rule).not.toBeNull()
    // 12px text becomes 13px.
    expect(Number(rule![1]) / 100).toBeCloseTo(13 / 12, 4)
  })

  it('the dashboard shell carries the marker', () => {
    expect(read('app/dashboard/layout.tsx')).toMatch(
      /<div data-dashboard-shell className="flex h-dvh/,
    )
  })

  it('every text size is in rem, so all of them follow the root', () => {
    const sizes = [...typography.matchAll(/--text-size-[\d-]+:\s*([^;]+);/g)].map((m) =>
      m[1]!.trim(),
    )
    expect(sizes.length).toBeGreaterThan(10)
    for (const size of sizes) expect(size).toMatch(/^[\d.]+rem$/)
  })

  it('the sidebar sets its text with tokens, not px', () => {
    const dir = join(process.cwd(), 'components/ui/sidebar')
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.tsx'))) {
      expect(read(`components/ui/sidebar/${file}`), file).not.toMatch(/\btext-\[[\d.]+px\]/)
    }
  })

  it('the sidebar stays at Figma’s size: every rem type and spacing token is pinned back to px inside it', () => {
    expect(read('components/ui/sidebar/sidebar.tsx')).toContain('data-fixed-type=""')
    const start = globals.indexOf('html:has([data-dashboard-shell]) [data-fixed-type] {')
    expect(start).toBeGreaterThan(-1)
    const block = globals.slice(start, globals.indexOf('}', start))
    const rem = /^\s*(--(?:text|leading|spacing)-[\w-]+):\s*([\d.]+)rem;/gm
    const tokens = [...typography.matchAll(rem), ...theme.matchAll(rem)]
    expect(tokens.length).toBeGreaterThan(40)
    for (const [, name, value] of tokens) {
      expect(block, name).toContain(`${name}: ${Number(value) * 16}px;`)
    }
    // Tokens built on them are declared again, so they resolve to the px values.
    expect(block).toContain('--text-body-s: var(--text-size-13);')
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
    const tokens = [...theme.matchAll(/--spacing-([\d_]+):\s*([\d.]+)rem;/g)]
    expect(tokens.length).toBe([...theme.matchAll(/--spacing-[\d_]+:/g)].length)
    expect(tokens.length).toBeGreaterThan(20)
    for (const [, name, rem] of tokens) {
      expect(Number(rem) * 16, `--spacing-${name}`).toBeCloseTo(Number(name!.replace('_', '.')), 6)
    }
  })

  it('the job steps’ page spacing is in tokens and rem, so it grows with the text', () => {
    const details = read('app/dashboard/jobs/new/page.tsx')
    // 693px column, 40/44px gaps and padding, centred on 1023px.
    expect(details).toContain(
      '`flex w-[43.3125rem] max-w-full flex-col gap-40 p-40 min-[1240px]:gap-44 ${CENTRED_STEP}`',
    )
    expect(read('components/jobs/create/step-layout.ts')).toContain(
      "'min-[1240px]:ml-[max(0px,calc((100%_-_63.9375rem)/2))]'",
    )
    // The application form starts at the same edge, with its phone beside it.
    expect(read('app/dashboard/jobs/new/application/page.tsx')).toContain('${CENTRED_STEP}')
    const form = read('components/jobs/create/job-details-form.tsx')
    // The tips 676px in and 277px wide; sections 24px and fields 16px apart.
    expect(form).toContain('left-[42.25rem] hidden w-[17.3125rem]')
    // Each tip centres on its section's fields (Figma 8973:613907), so no fixed px offset.
    expect(form).toContain('top-1/2 left-[42.25rem]')
    expect(form).not.toMatch(/top=\{\d+\}/)
    // A tip shows only while its section is hovered; without hover it stays.
    expect(form).toContain('group-hover/tips:opacity-100')
    expect(form).toContain('[@media(hover:none)]:opacity-100')
    expect(form.match(/<section className=\{TIP_SECTION\}/g)).toHaveLength(
      form.match(/<Tips>/g)!.length,
    )
    expect(form).not.toMatch(/gap-\[24px\]|items-start gap-\[16px\]|w-\[384px\]/)
    for (const step of ['application', 'permissions', 'publish']) {
      // 640px column with 40px padding.
      expect(read(`app/dashboard/jobs/new/${step}/page.tsx`), step).toMatch(
        step === 'application'
          ? /"w-\[40rem\] max-w-full shrink-0 p-40"/
          : // The same starting edge as the first two steps.
            /`w-\[40rem\] max-w-full p-40 \$\{CENTRED_STEP\}`/,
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

  it('a field’s label, input and helper keep their spacing as the text grows', () => {
    // Label, field and helper 6px apart (8px for the file upload button): tokens, in rem.
    for (const file of [
      'components/ui/input/text-input.tsx',
      'components/ui/input/date-input.tsx',
      'components/ui/rich-text-input/rich-text-input.tsx',
      'components/ui/textarea/textarea.tsx',
      'components/ui/group-input/group-input.tsx',
      'components/ui/file-upload/image-upload.tsx',
      'components/ui/input-code/input-code.tsx',
      'components/ui/otp-input/otp-input.tsx',
      'components/ui/input-selection/input-selection.tsx',
    ]) {
      const source = read(file)
      expect(source, file).toMatch(/flex flex-col gap-6\b/)
      expect(source, file).not.toContain('flex flex-col gap-[6px]')
    }
    expect(read('components/ui/file-upload/file-upload.tsx')).toContain("? 'gap-8' : 'gap-6'")
    // The label line is at least 9px of trimmed text (10px with Figma's label icon), 14.4px
    // between wrapped lines; the helper trims 5px off a 19.2px line. All in rem.
    const label = read('components/ui/input/label-wrapper.tsx')
    expect(label).toContain(
      "flex ${withIcon ? 'min-h-[0.625rem]' : 'min-h-[0.5625rem]'} items-start gap-[2px] leading-none",
    )
    // 12px, or 13px on a live form's question; both utilities are in rem.
    expect(label).toContain("'text-body-s font-semibold text-text-primary'")
    expect(label).toContain('text-body-xs font-medium-550')
    expect(label).toContain(
      "'pt-[calc((0.625rem-0.727em)/2)]' : 'pt-[calc((0.5625rem-0.727em)/2)]'",
    )
    expect(label).toContain('leading-14_4')
    expect(label).toContain(
      "flex flex-col gap-8 ${prod ? `pl-[3px] ${subtext ? 'pb-6' : 'pb-4'}` : ''}",
    )
    expect(label).not.toMatch(/h-\[9px\]|gap-\[8px\]|pb-\[[46]px\]/)
    expect(read('components/ui/input/helper-text.tsx')).toContain('-my-[0.3125rem] inline-flex')
    expect(typography).toMatch(/--leading-19-2:\s*1\.2rem;/)
  })
})
