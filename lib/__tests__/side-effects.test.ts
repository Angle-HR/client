// @vitest-environment node
// package.json says only stylesheets have side effects ("sideEffects"), so in a
// production build Turbopack may drop any other module whose exports go unused,
// along with whatever it does when it loads. That is safe while these hold:
// nothing but a stylesheet is imported just for what it does on load, and the
// only modules that do something on load are ones imported for their exports.
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// Tracked and new (not yet committed) files that are on disk: `git ls-files`
// alone would skip new files and list deleted ones.
const files = execSync('git ls-files --cached --others --exclude-standard', { encoding: 'utf8' })
  .split('\n')
  .filter((f) => existsSync(f))
  .filter((f) => /\.(ts|tsx|mts|mjs)$/.test(f) && !f.endsWith('.d.ts'))
  .filter((f) => !/\.test\.|__tests__|^scripts\/|^vitest\./.test(f))

const parsed = files.map((file) => ({
  file,
  source: ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true),
}))

describe('what the sideEffects setting relies on', () => {
  it('only stylesheets are imported for their side effects', () => {
    const bare = parsed.flatMap(({ file, source }) =>
      source.statements
        .filter((s): s is ts.ImportDeclaration => ts.isImportDeclaration(s) && !s.importClause)
        .map((s) => `${file} → ${(s.moduleSpecifier as ts.StringLiteral).text}`),
    )
    expect(bare.length).toBeGreaterThan(0)
    for (const line of bare) expect(line).toMatch(/\.s?css$/)
  })

  it('no module but the start-up file does anything when it loads', () => {
    const doers = parsed.flatMap(({ file, source }) =>
      source.statements
        .filter(
          (s) =>
            (ts.isExpressionStatement(s) && !ts.isStringLiteral(s.expression)) ||
            ts.isIfStatement(s) ||
            ts.isForStatement(s) ||
            ts.isForOfStatement(s) ||
            ts.isTryStatement(s),
        )
        .map(() => file),
    )
    // The API client keeps its token handling inside each request, not in
    // interceptors set up on load, so nothing here needs to be kept for its effects.
    // Next loads instrumentation-client.ts for its effect, so package.json names it to keep it.
    expect([...new Set(doers)]).toEqual(['instrumentation-client.ts'])
    const { sideEffects } = JSON.parse(readFileSync('package.json', 'utf8')) as {
      sideEffects: string[]
    }
    expect(sideEffects).toContain('./instrumentation-client.ts')
  })
})
