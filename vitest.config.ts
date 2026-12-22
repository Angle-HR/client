import { resolve } from 'path'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, '.'),
    },
  },
  test: {
    // Component tests need a DOM. Tests of plain logic opt out with a
    // `// @vitest-environment node` first line, which skips jsdom's setup.
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    // Tests read CSS files as text; none import a stylesheet to render it.
    css: false,
    // Each file runs in a fresh VM context inside a reused worker, instead of a
    // fresh worker and jsdom per file: the suite takes ~6 s instead of ~14 s,
    // for ~130 MB more memory. Built-ins differ between contexts, so a test that
    // checks `instanceof` on something made by a dependency may need care.
    pool: 'vmForks',
    // Only there to stop a test that hangs. The slowest take 1-2 s on an idle
    // laptop, and on a busy or slower machine (CI) passed vitest's default 5 s.
    testTimeout: 15_000,
  },
})
