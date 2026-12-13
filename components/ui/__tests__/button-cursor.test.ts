import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')

describe('button cursor', () => {
  it('shows the hand on every enabled button, from the base layer so utilities win', () => {
    const base = globals.match(/@layer base \{([\s\S]*?)\n\}/)?.[1] ?? ''
    expect(base).toMatch(
      /button:not\(:disabled, \[aria-disabled='true'\]\),\s*\[role='button'\]:not\(\[aria-disabled='true'\]\) \{\s*cursor: pointer;/,
    )
  })
})
