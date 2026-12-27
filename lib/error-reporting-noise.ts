/** Errors that say nothing about our code. */
const NOISE = [
  /ResizeObserver loop/,
  /^Script error\.?$/,
  // The connection dropped, in Chrome, Firefox and Safari's words.
  /Failed to fetch|NetworkError when attempting|^Load failed$|network connection was lost/i,
  // Someone had the page open while a new version went live.
  /Loading (CSS )?chunk|Failed to load chunk|dynamically imported module/i,
]

/** Whether an error is a fault in our own code, and not a browser extension, a lost connection or a failed or cancelled request. */
function isOurs(error: Error): boolean {
  // A failed request isn't a fault in the page, and the server has its own record of it.
  if (error.name === 'AbortError' || error.name === 'ApiError') return false
  if (NOISE.some((pattern) => pattern.test(error.message))) return false
  return !!error.stack?.includes('/_next/static/') && !/-extension:\/\//.test(error.stack)
}

export { isOurs }
