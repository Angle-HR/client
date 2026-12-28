import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { EXAMPLES } from '@/docs/examples/registry'
import { DOCS_NAV } from '@/docs/nav'

const PAGES = join(process.cwd(), 'app/docs/components')
const read = (slug: string) => readFileSync(join(PAGES, slug, 'page.mdx'), 'utf8')
const slugs = readdirSync(PAGES)

afterEach(cleanup)

describe('docs pages', () => {
  it('lists every component page in the sidebar, and no page that is missing', () => {
    const linked = DOCS_NAV.flatMap((group) => group.items.map((item) => item.href))
      .filter((href) => href.startsWith('/docs/components/'))
      .map((href) => href.replace('/docs/components/', ''))
    expect([...linked].sort()).toEqual([...slugs].sort())
  })

  it('has every example and Figma picture its pages show', () => {
    for (const slug of slugs) {
      const page = read(slug)
      for (const [, name] of page.matchAll(/<Example\s+name="([^"]+)"/g))
        expect(EXAMPLES, `${slug} shows ${name}`).toHaveProperty([name!])
      for (const [, src] of page.matchAll(/src="(\/docs\/figma\/[^"]+)"/g))
        expect(existsSync(join(process.cwd(), 'public', src!)), `${slug} shows ${src}`).toBe(true)
    }
  })

  const added =
    /^(stage-chip|selection-bar|menus|board|no-matches|people-pickers|note-field|unsaved-changes)\//
  for (const name of Object.keys(EXAMPLES).filter((key) => added.test(key)))
    it(`${name} renders`, () => {
      const Component = EXAMPLES[name]!
      const { container } = render(<Component />)
      expect(container.innerHTML).not.toBe('')
    })
})
