import { safeHtml } from '../safe-html'

import type { PreviewJob } from './application-preview'

/**
 * The text "Copy for LinkedIn" copies (Figma 9270:377386, "Formatted job post,
 * ready for LinkedIn"). Figma doesn't draw the post itself, so its wording and
 * order are the code's own. LinkedIn keeps line breaks but no other formatting,
 * so lists become "• " lines.
 */

/** LinkedIn takes 3,000 characters in a post. */
const MAX_POST = 3000

const BLOCKS = 'P,DIV,SECTION,H1,H2,H3,H4,H5,H6,UL,OL,BLOCKQUOTE,PRE,TABLE,TR,HR'
const GAP = '\n\n'

function writeText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\s+/g, ' ')
  if (!(node instanceof Element)) return ''
  if (node.tagName === 'BR') return '\n'
  const inner = Array.from(node.childNodes, writeText).join('')
  if (node.tagName === 'LI') {
    const list = node.parentElement
    const mark = list?.tagName === 'OL' ? `${Array.from(list.children).indexOf(node) + 1}. ` : '• '
    return `\n${mark}${inner.trim()}`
  }
  return node.matches(BLOCKS) ? `${GAP}${inner}${GAP}` : inner
}

/** A description's words, with its paragraphs and lists as plain lines. Needs a browser. */
function htmlToText(html: string): string {
  // Only read for its words, in a document of its own; it never reaches the page.
  const doc = new DOMParser().parseFromString(safeHtml(html), 'text/html')
  return Array.from(doc.body.childNodes, writeText)
    .join('')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, GAP)
    .trim()
}

/** `text` in at most `max` characters, cut after a whole word. */
function shorten(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const at = cut.search(/\s\S*$/)
  return `${(at > 0 ? cut.slice(0, at) : cut).trimEnd()}…`
}

function linkedInPost(job: PreviewJob, url: string): string {
  const title = job.title.trim()
  const opening = job.companyName
    ? `${job.companyName} is hiring: ${title}`
    : `We’re hiring: ${title}`
  const facts = [
    ['Location', job.location],
    ['Workplace', job.workplace],
    ['Employment type', job.employmentType],
    ['Pay', job.pay],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n')
  const closing = `Apply here: ${url}`
  const room = MAX_POST - [opening, facts, closing].join(GAP).length - GAP.length
  const about = shorten(htmlToText(job.descriptionHtml), room)
  return [opening, facts, about, closing].filter(Boolean).join(GAP)
}

export { MAX_POST, linkedInPost }
