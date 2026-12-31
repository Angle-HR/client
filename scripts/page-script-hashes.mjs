// Runs after `next build`. Next writes a few inline scripts into every ready-made page. The security policy
// (lib/security-policy.ts) allows a script by its hash, so this lists the hashes for each page, and proxy.ts reads
// the list when the app runs.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'

const FILE = 'page-script-hashes.json'
const pagesFolder = join('.next', 'server', 'app')
const pages = {}

for (const file of readdirSync(pagesFolder, { recursive: true })) {
  if (!file.endsWith('.html')) continue
  const html = readFileSync(join(pagesFolder, file), 'utf8')
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attributes]) => !/\ssrc=/.test(attributes))
    .map(([, , script]) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`)
  const page = file.split(sep).join('/').slice(0, -'.html'.length)
  pages[`/${page}`] = [...new Set(scripts)]
}

if (!pages['/_not-found'] || !pages['/login']) {
  console.error('page-script-hashes: the build has no /_not-found or /login page')
  process.exit(1)
}
// The standalone copy is the one Docker ships.
for (const folder of ['.next', join('.next', 'standalone', '.next')])
  if (existsSync(folder)) writeFileSync(join(folder, FILE), JSON.stringify(pages))
console.log(`page-script-hashes: ${Object.keys(pages).length} pages`)
