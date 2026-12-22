/**
 * Email signatures (Figma: Attachments, Signature and deleting Emails,
 * 10670:733089). Each person has their own, one of them the default, which a
 * new email starts with.
 *
 * Not in the API yet: signatures, and the `signature_html` of an email. The
 * mock API has them; staging answers 404, so the composer's Signature button
 * keeps adding the templates' sign-off there.
 */

interface ApiSignature {
  id?: string
  name?: string
  html?: string
  is_default?: boolean
}

interface Signature {
  id: string
  name: string
  /** Cleaned (`cleanSignature`), so it is safe to draw. */
  html: string
  isDefault: boolean
}

/** What saves a signature; what is left out stays as it was. */
interface SignatureBody {
  name?: string
  html?: string
  is_default?: boolean
  /** The signature a new one goes under in the list. On top by default. */
  after?: string
}

const NAME_MAX = 50
const IMAGE_ACCEPT = '.png,.jpg,.jpeg,.webp'
/** Figma draws the picture 44px tall. */
const IMAGE_HEIGHT = 44

const SAFE_HREF = /^(https?:|mailto:|tel:)/i
const SAFE_IMAGE = /^(data:image\/(png|jpeg|webp|gif);base64,|https:)/i
const KEPT = new Set(['P', 'B', 'I', 'U', 'S', 'UL', 'OL', 'LI'])
const RENAMED: Record<string, string> = {
  STRONG: 'B',
  EM: 'I',
  DIV: 'P',
  H1: 'P',
  H2: 'P',
  H3: 'P',
}
const DROPPED = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'SVG', 'MATH'])

const escapeText = (text: string): string =>
  text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c)
const escapeAttribute = (text: string): string => escapeText(text).replace(/"/g, '&quot;')

function cleanNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return escapeText(node.nodeValue ?? '')
  if (!(node instanceof Element)) return ''
  const own = node.tagName.toUpperCase()
  if (DROPPED.has(own)) return ''
  const tag = RENAMED[own] ?? own
  if (tag === 'BR') return '<br>'
  if (tag === 'IMG') {
    const src = node.getAttribute('src') ?? ''
    if (!SAFE_IMAGE.test(src)) return ''
    const alt = node.getAttribute('alt') ?? ''
    return `<img src="${escapeAttribute(src)}" alt="${escapeAttribute(alt)}" height="${IMAGE_HEIGHT}">`
  }
  const inside = [...node.childNodes].map(cleanNode).join('')
  if (tag === 'A') {
    const href = (node.getAttribute('href') ?? '').trim()
    if (!SAFE_HREF.test(href)) return inside
    return `<a href="${escapeAttribute(href)}" target="_blank" rel="noopener noreferrer">${inside}</a>`
  }
  if (!KEPT.has(tag)) return inside
  const name = tag.toLowerCase()
  return `<${name}>${inside}</${name}>`
}

/**
 * Only what the editor can make: lines, bold, italic, underline, lists, web,
 * mail and phone links, and pictures. Anything else is dropped, since others
 * on the team see it with the email.
 */
function cleanSignature(html: string): string {
  if (typeof DOMParser === 'undefined') return ''
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  return [...body.childNodes].map(cleanNode).join('')
}

/** Nothing to see: no words and no picture. */
function isBlankSignature(html: string): boolean {
  return !/<img\b/i.test(html) && !html.replace(/<[^>]*>|&nbsp;/g, '').trim()
}

const LINKABLE = /https?:\/\/[^\s<>]+|www\.[^\s<>]+|[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}/gi

/** Where a typed address goes, or null when it isn't one. */
function linkFor(text: string): string | null {
  const value = text.trim()
  if (!value || /\s/.test(value)) return null
  if (SAFE_HREF.test(value)) return value
  if (/^[^@]+@[^@]+\.[a-z]{2,}$/i.test(value)) return `mailto:${value}`
  return /^[^:/]+\.[a-z]{2,}([/?#].*)?$/i.test(value) ? `https://${value}` : null
}

/** Makes links of the web and email addresses in it, as Figma draws them. */
function linkAddresses(html: string): string {
  if (typeof DOMParser === 'undefined') return html
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  while (walker.nextNode()) texts.push(walker.currentNode as Text)
  let changed = false
  for (const text of texts) {
    if (text.parentElement?.closest('a')) continue
    const value = text.data
    const parts: Array<Node | string> = []
    let last = 0
    for (const match of value.matchAll(LINKABLE)) {
      const address = match[0].replace(/[.,;:!?)]+$/, '')
      const href = linkFor(address)
      if (!href) continue
      const link = doc.createElement('a')
      link.href = href
      link.textContent = address
      parts.push(value.slice(last, match.index), link)
      last = match.index + address.length
    }
    if (parts.length === 0) continue
    text.replaceWith(...parts, value.slice(last))
    changed = true
  }
  return changed ? doc.body.innerHTML : html
}

function toSignature(row: ApiSignature): Signature {
  return {
    id: row.id ?? '',
    name: row.name ?? '',
    html: cleanSignature(row.html ?? ''),
    isDefault: row.is_default === true,
  }
}

/** Figma: "New signature(copy)", with no space before the bracket. */
function copyName(name: string): string {
  return `${name.slice(0, NAME_MAX - 6)}(copy)`
}

/**
 * The signature an email ends with: the one picked, none (`null`), or the
 * default when nothing was picked. One that has since been deleted is none.
 */
function signatureOf(
  signatures: ReadonlyArray<Signature> | null | undefined,
  picked: string | null | undefined,
): Signature | null {
  if (!signatures || picked === null) return null
  return (
    signatures.find((item) => (picked === undefined ? item.isDefault : item.id === picked)) ?? null
  )
}

export {
  IMAGE_ACCEPT,
  IMAGE_HEIGHT,
  NAME_MAX,
  cleanSignature,
  copyName,
  isBlankSignature,
  linkAddresses,
  linkFor,
  signatureOf,
  toSignature,
}
export type { ApiSignature, Signature, SignatureBody }
