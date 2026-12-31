import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

import { NextResponse } from 'next/server'

import {
  NOT_FOUND_PAGE,
  PAGE_HASHES_FILE,
  POLICY_HEADER,
  securityPolicy,
} from '@/lib/security-policy'

import type { PageHashes } from '@/lib/security-policy'
import type { NextRequest } from 'next/server'

/** Empty when the build was made without the hashing step; those pages then report their own scripts. */
function readPageHashes(): PageHashes {
  const file = join(/* turbopackIgnore: true */ process.cwd(), '.next', PAGE_HASHES_FILE)
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as PageHashes) : {}
}

let pageHashes: PageHashes | undefined

/** Puts the security policy on every page. */
export function proxy(request: NextRequest): NextResponse {
  // The dev server needs `eval` and writes its own scripts, so it would only report itself.
  if (process.env.NODE_ENV === 'development') return NextResponse.next()
  pageHashes ??= readPageHashes()
  const { pathname } = request.nextUrl

  const known = pageHashes[pathname]
  if (known) {
    const response = NextResponse.next()
    response.headers.set(POLICY_HEADER, securityPolicy(pathname, { hashes: known }))
    return response
  }

  // Drawn on request: Next reads the nonce from this request header and puts it on its scripts.
  // An address that doesn't exist gets the ready-made "not found" page, so its hashes go in too.
  const policy = securityPolicy(pathname, {
    hashes: pageHashes[NOT_FOUND_PAGE] ?? [],
    nonce: Buffer.from(crypto.randomUUID()).toString('base64'),
  })
  const headers = new Headers(request.headers)
  headers.set(POLICY_HEADER, policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set(POLICY_HEADER, policy)
  return response
}

export const config = {
  matcher: [
    {
      // Pages only: not Next's own files, the API, or the files in public/.
      source: '/((?!_next/|api/|.*\\.(?:png|svg|webp|webmanifest|ico|txt|xml)$).*)',
      // Links loading ahead fetch data, not a page.
      missing: [{ type: 'header', key: 'next-router-prefetch' }],
    },
  ],
}
