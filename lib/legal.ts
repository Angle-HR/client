/**
 * The legal pages people agree to when they sign up or sign in, on the live
 * site. Absolute, so staging and local builds link to the published terms, not
 * their own copies of the pages.
 */
const LIVE_SITE = 'https://tryopenhr.com'

const PRIVACY_POLICY_URL = `${LIVE_SITE}/privacy-policy`
const TERMS_URL = `${LIVE_SITE}/terms`

export { PRIVACY_POLICY_URL, TERMS_URL }
