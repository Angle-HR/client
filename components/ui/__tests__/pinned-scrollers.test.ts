// A page scroller with pinned titles must not bounce at its ends: the bounce
// drags the pinned row along, so the titles move after a fast scroll.
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

describe('Scrollers with pinned titles do not bounce', () => {
  it.each([
    ['components/applications/applications-view.tsx', 'overflow-y-auto'],
    ['app/dashboard/jobs/page.tsx', 'overflow-auto'],
    ['components/jobs/jobs-board.tsx', 'overflow-auto'],
    ['components/jobs/templates/templates-panel.tsx', 'overflow-auto'],
    ['components/jobs/templates/templates-board.tsx', 'overflow-auto'],
    // The application form's phone stays put, and so do the tabs inside it.
    ['app/dashboard/jobs/new/application/page.tsx', 'overflow-y-auto'],
    ['components/jobs/create/application-preview.tsx', 'overflow-y-auto'],
  ])('%s', (file, overflow) => {
    const scrollers = [...readFileSync(file, 'utf8').matchAll(/className="([^"]*)"/g)]
      .map((match) => match[1]!.split(/\s+/))
      .filter((classes) => classes.includes(overflow) && classes.includes('min-h-0'))
    expect(scrollers).toHaveLength(1)
    expect(scrollers[0]).toContain('overscroll-none')
  })
})
