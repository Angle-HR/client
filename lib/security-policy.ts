import { createHash } from 'crypto'

import { analyticsId, MARKETING_PATHS } from './analytics'

/**
 * What a page may load, run and talk to (a Content-Security-Policy). If harmful code ever gets
 * into a page, the browser refuses to run it or to send data to an address not listed here.
 *
 * Report-only for now: browsers note what they would have blocked and block nothing.
 * `error-reporting.ts` sends those notes to GlitchTip. Once staging has been quiet for a while,
 * change the header's name to `Content-Security-Policy` to enforce it.
 *
 * Server only: `proxy.ts` puts it on every page.
 */
const POLICY_HEADER = 'Content-Security-Policy-Report-Only'

/** Written after the build by `scripts/page-script-hashes.mjs`: page address to script hashes. */
const PAGE_HASHES_FILE = 'page-script-hashes.json'
/** The page Next shows for an address that doesn't exist. */
const NOT_FOUND_PAGE = '/_not-found'
type PageHashes = Record<string, string[]>

/** Where candidates' files are kept: Open HR's AWS regions, in each form their links can take. */
const FILE_STORAGE = ['eu-west-2', 'eu-central-1'].flatMap((region) => [
  `https://s3.${region}.amazonaws.com`,
  `https://*.s3.${region}.amazonaws.com`,
  `https://*.s3.dualstack.${region}.amazonaws.com`,
])

const hashOf = (script: string): string =>
  `'sha256-${createHash('sha256').update(script).digest('base64')}'`

/** The inline script `@next/third-parties` adds for Google Analytics. A test keeps the two the same. */
const analyticsScript = (id: string): string => `
          window['dataLayer'] = window['dataLayer'] || [];
          function gtag(){window['dataLayer'].push(arguments);}
          gtag('js', new Date());

          gtag('config', '${id}' );`

/** The site part of an address. None for a relative one, which `'self'` covers, or a missing one. */
function originOf(address: string | undefined): string[] {
  if (!address || !URL.canParse(address)) return []
  return [new URL(address).origin]
}

interface PageScripts {
  hashes: string[]
  /** For a page drawn on request, whose scripts aren't known in advance. */
  nonce?: string
}

function securityPolicy(pathname: string, { hashes, nonce }: PageScripts): string {
  const isMarketing = MARKETING_PATHS.includes(pathname)
  const googleId = isMarketing ? analyticsId() : undefined
  const scripts = [...hashes, ...(nonce ? [`'nonce-${nonce}'`] : [])]
  const connections = [
    ...originOf(process.env.NEXT_PUBLIC_API_BASE_URL),
    ...originOf(process.env.NEXT_PUBLIC_ERROR_DSN),
    ...originOf(process.env.NEXT_PUBLIC_GOOGLE_PLACES_URL ?? 'https://places.googleapis.com'),
    ...FILE_STORAGE,
  ]
  // The waitlist form, and the survey that follows it.
  if (isMarketing || pathname === '/survey')
    connections.push(
      ...originOf(process.env.NEXT_PUBLIC_WAITLIST_API_URL || 'https://tryopenhr.com'),
    )
  if (googleId) {
    scripts.push(hashOf(analyticsScript(googleId)), 'https://www.googletagmanager.com')
    connections.push(
      'https://www.googletagmanager.com',
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
    )
  }
  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", ...scripts]],
    // Inline styles can't run code, and React writes them for every measured size.
    ['style-src', ["'self'", "'unsafe-inline'"]],
    // Any https image: company logos and pictures in email signatures live on other sites.
    ['img-src', ["'self'", 'data:', 'blob:', 'https:']],
    ['font-src', ["'self'", 'data:']],
    ['connect-src', ["'self'", ...connections]],
    ['frame-src', ["'none'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'none'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
  ]
  return directives.map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ')
}

export { NOT_FOUND_PAGE, PAGE_HASHES_FILE, POLICY_HEADER, analyticsScript, hashOf, securityPolicy }
export type { PageHashes }
