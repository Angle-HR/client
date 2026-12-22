/**
 * HTML someone wrote, made safe to put in the page. It keeps the text, the
 * structure and the formatting as they were saved, and nothing else: only the
 * tags below, and no attributes but a safe link's address. So nothing in it
 * can run, load, or send anything.
 *
 * The API stores job descriptions as it gets them, so they are cleaned here,
 * where they are shown. Show HTML with `components/safe-html.tsx`.
 */

const KEEP = new Set(
  (
    'P BR HR DIV SECTION H1 H2 H3 H4 H5 H6 UL OL LI BLOCKQUOTE PRE CODE ' +
    'B STRONG I EM U INS S STRIKE DEL SUB SUP A TABLE THEAD TBODY TFOOT TR TH TD'
  ).split(' '),
)

/** What is inside these isn't text to read. Any other tag goes, and its text stays. */
const DROP = new Set(
  (
    'SCRIPT STYLE TEMPLATE NOSCRIPT IFRAME OBJECT EMBED SVG MATH TITLE TEXTAREA SELECT ' +
    'AUDIO VIDEO CANVAS XMP NOEMBED NOFRAMES PLAINTEXT'
  ).split(' '),
)

/** Addresses a link may open. Anything else, such as javascript:, isn't a link. */
const SAFE_HREF = /^(https?:|mailto:|tel:)/i

function copyInto(target: Node, source: Node, doc: Document): void {
  for (const node of Array.from(source.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      target.appendChild(doc.createTextNode(node.textContent ?? ''))
      continue
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue
    const el = node as HTMLElement
    const tag = el.tagName.toUpperCase()
    // Hidden text would show once its attributes are gone.
    if (DROP.has(tag) || el.hidden || el.style?.display === 'none') continue
    if (!KEEP.has(tag)) {
      copyInto(target, el, doc)
      continue
    }
    const copy = doc.createElement(tag)
    const href = tag === 'A' ? el.getAttribute('href')?.trim() : undefined
    if (href && SAFE_HREF.test(href)) copy.setAttribute('href', href)
    // Added before it is filled: moving a full copy costs more the deeper it is.
    target.appendChild(copy)
    copyInto(copy, el, doc)
  }
}

/** Needs a browser: on the server it returns nothing rather than HTML it can't check. */
function safeHtml(html: string): string {
  if (!html || typeof document === 'undefined') return ''
  // A document with no window is inert: scripts don't run and images don't load.
  const doc = document.implementation.createHTMLDocument('')
  const source = doc.createElement('div')
  source.innerHTML = html
  // A field named "tagName" replaces its form's own tagName, so names go first.
  for (const el of source.querySelectorAll('[name], [id]')) {
    Element.prototype.removeAttribute.call(el, 'name')
    Element.prototype.removeAttribute.call(el, 'id')
  }
  const clean = doc.createElement('div')
  copyInto(clean, source, doc)
  return clean.innerHTML
}

export { SAFE_HREF, safeHtml }
