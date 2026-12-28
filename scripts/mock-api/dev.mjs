#!/usr/bin/env node
/**
 * `npm run dev:mock [-- --port 3010]`: the app against the mock API, no staging.
 * Starts the mock server (server.mjs) and `next dev` with the dev proxy pointed
 * at it, so the dashboard loads signed in with sample data.
 */
import { spawn } from 'node:child_process'

const port = process.env.MOCK_API_PORT ?? '4010'
process.env.MOCK_API_PORT = port

await import('./server.mjs')

const child = spawn('npm', ['run', 'dev', '--', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NEXT_PUBLIC_API_BASE_URL: '/api/v1',
    DEV_API_PROXY_TARGET: `http://localhost:${port}`,
    // Address search answers from the mock too, never from Google.
    NEXT_PUBLIC_GOOGLE_PLACES_URL: '/api/v1/__mock/google',
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: 'mock',
  },
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    child.kill(signal)
    process.exit(0)
  })
}
child.on('exit', (code) => process.exit(code ?? 0))
