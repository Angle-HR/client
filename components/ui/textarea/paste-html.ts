/**
 * What the rich-text editor inserts when something is pasted into it. The
 * text keeps the formatting it was copied with, as far as the editor shows it:
 *
 * - Paragraphs and the lines in them. A source written line by line (Google
 *   Docs and Word paragraphs with no space after, mail and notes apps' <div>s,
 *   <br>s) stays as lines of one paragraph; a blank line starts the next one.
 * - Headings (h4 to h6 become h3), bulleted and numbered lists, nested lists
 *   and Word's own lists.
 * - Bold, italic, underline, strikethrough and links (http, mailto, tel),
 *   whether they come as tags or as styles, as Google Docs and Word send them.
 *
 * Fonts, sizes, colours, highlights and images are dropped, so the text stays
 * in the field's own type and colours.
 */

type Format = 'b' | 'i' | 'u' | 's'

interface Context {
  formats: ReadonlySet<Format>
  href?: string
  /** Spaces and line breaks in the text count (<pre>, white-space: pre-wrap). */
  pre: boolean
  /** Headings are already bold, so bold inside one is dropped. */
  heading: boolean
}

interface Block {
  html: string
  /** text: lines still to wrap in a paragraph; block: a heading; list: a list. */
  kind: 'text' | 'block' | 'list'
}

const SKIP =
  /^(SCRIPT|STYLE|META|TITLE|HEAD|LINK|TEMPLATE|NOSCRIPT|IMG|PICTURE|SVG|MATH|VIDEO|AUDIO|CANVAS|IFRAME|OBJECT|EMBED|BUTTON|INPUT|SELECT|TEXTAREA)$/
/** Hold blocks of their own, so they add no line breaks. */
const CONTAINER =
  /^(BODY|SECTION|ARTICLE|HEADER|FOOTER|MAIN|ASIDE|NAV|FIGURE|BLOCKQUOTE|ADDRESS|TABLE|THEAD|TBODY|TFOOT|DL|FORM|FIELDSET|CENTER|DETAILS)$/
/** Each one is a line of the paragraph it sits in. */
const LINE = /^(DIV|TR|DT|DD|CAPTION|FIGCAPTION|LEGEND|SUMMARY)$/
const BLOCKISH = new RegExp(
  `^(P|H[1-6]|UL|OL|LI|PRE|HR|${CONTAINER.source.slice(2, -2)}|${LINE.source.slice(2, -2)})$`,
)
const SAFE_HREF = /^(https?:|mailto:|tel:)/i
const ROOT: Context = { formats: new Set(), pre: false, heading: false }

const escapeText = (text: string) =>
  text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c)
const escapeAttr = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const hasText = (node: Node) => /\S/.test(node.textContent ?? '')

/**
 * The pasted document's own CSS rules (Word, Pages and TextEdit put paragraph
 * spacing and some bold in a <style> block), in order. Inline styles win.
 */
function styleRules(doc: Document): CSSStyleRule[] {
  const rules: CSSStyleRule[] = []
  for (const sheet of Array.from(doc.styleSheets ?? [])) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        if ('selectorText' in rule && 'style' in rule) rules.push(rule as CSSStyleRule)
      }
    } catch {
      // A sheet that can't be read adds nothing.
    }
  }
  return rules
}

type StyleOf = (el: HTMLElement, property: keyof CSSStyleDeclaration) => string

function styleReader(rules: CSSStyleRule[]): StyleOf {
  const matched = new WeakMap<Element, CSSStyleRule[]>()
  function rulesFor(el: Element): CSSStyleRule[] {
    let found = matched.get(el)
    if (!found) {
      found = rules.filter((rule) => {
        try {
          return el.matches(rule.selectorText)
        } catch {
          // Word's selectors include some browsers can't parse.
          return false
        }
      })
      matched.set(el, found)
    }
    return found
  }
  return (el, property) => {
    const inline = String(el.style?.[property] ?? '')
    if (inline || rules.length === 0) return inline
    let value = ''
    for (const rule of rulesFor(el)) value = String(rule.style[property] ?? '') || value
    return value
  }
}

/** The bold, italic, underline, strikethrough and link this element sets or clears. */
function contextOf(el: HTMLElement, tag: string, parent: Context, styleOf: StyleOf): Context {
  const formats = new Set(parent.formats)
  const weight = styleOf(el, 'fontWeight')
  const number = Number(weight)
  if (
    weight === 'bold' ||
    weight === 'bolder' ||
    number >= 600 ||
    ((tag === 'B' || tag === 'STRONG') && !weight)
  )
    formats.add('b')
  // Google Docs wraps the whole paste in <b style="font-weight:normal">.
  else if (weight === 'normal' || weight === 'lighter' || (number > 0 && number < 600))
    formats.delete('b')

  const fontStyle = styleOf(el, 'fontStyle')
  if (
    fontStyle === 'italic' ||
    fontStyle === 'oblique' ||
    (/^(I|EM|CITE|DFN|VAR)$/.test(tag) && !fontStyle)
  )
    formats.add('i')
  else if (fontStyle === 'normal') formats.delete('i')

  const decoration = `${styleOf(el, 'textDecorationLine')} ${styleOf(el, 'textDecoration')}`
  if (/\bnone\b/.test(decoration)) {
    formats.delete('u')
    formats.delete('s')
  }
  if (/underline/.test(decoration) || tag === 'U' || tag === 'INS') formats.add('u')
  if (/line-through/.test(decoration) || /^(S|STRIKE|DEL)$/.test(tag)) formats.add('s')

  let href = parent.href
  const link = tag === 'A' ? el.getAttribute('href')?.trim() : undefined
  if (link && SAFE_HREF.test(link)) href = link

  const whiteSpace = styleOf(el, 'whiteSpace')
  const pre = tag === 'PRE' || /^(pre|pre-wrap|break-spaces)$/.test(whiteSpace) || parent.pre

  return { formats, href, pre, heading: parent.heading || /^H[1-6]$/.test(tag) }
}

/** The tags around a run of text in this context, links outermost. */
function tagsFor(context: Context): [string, string] {
  const names = (['b', 'i', 'u', 's'] as const).filter(
    (name) =>
      context.formats.has(name) &&
      !(name === 'b' && context.heading) &&
      // Links are underlined already.
      !(name === 'u' && context.href),
  )
  const link = context.href ? `<a href="${escapeAttr(context.href)}">` : ''
  return [
    link + names.map((name) => `<${name}>`).join(''),
    [...names]
      .reverse()
      .map((name) => `</${name}>`)
      .join('') + (context.href ? '</a>' : ''),
  ]
}

/** Collects runs of text into lines, lines into paragraphs, and the blocks in between. */
class Flow {
  readonly blocks: Block[] = []
  private lines: string[] = []
  private runs: { open: string; close: string; text: string }[] = []
  private list: { tag: 'ul' | 'ol'; items: string[] } | null = null

  text(raw: string, context: Context) {
    let text = context.pre ? raw : raw.replace(/[ \t\r\n\f]+/g, ' ')
    // A line never starts with a space it didn't type.
    if (this.runs.length === 0 && !context.pre) text = text.replace(/^ +/, '')
    if (!text) return
    this.flushList()
    const [open, close] = tagsFor(context)
    const last = this.runs.at(-1)
    if (last && last.open === open) last.text += escapeText(text)
    else this.runs.push({ open, close, text: escapeText(text) })
  }

  /** Ends the line; a line break on an empty line is a blank line, which ends the paragraph. */
  br() {
    if (this.runs.length > 0) this.endLine()
    else this.paragraph()
  }

  endLine() {
    const last = this.runs.at(-1)
    if (last) last.text = last.text.replace(/ +$/, '')
    const html = this.runs.map((run) => (run.text ? run.open + run.text + run.close : '')).join('')
    this.runs = []
    if (/\S/.test(html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' '))) this.lines.push(html)
  }

  paragraph() {
    this.endLine()
    if (this.lines.length === 0) return
    this.flushList()
    this.blocks.push({ html: this.lines.join('<br>'), kind: 'text' })
    this.lines = []
  }

  add(html: string, kind: 'block' | 'list') {
    this.paragraph()
    this.flushList()
    this.blocks.push({ html, kind })
  }

  /** One of Word's list paragraphs; neighbours of the same kind make one list. */
  listItem(tag: 'ul' | 'ol', html: string) {
    this.paragraph()
    if (this.list?.tag !== tag) this.flushList()
    this.list ??= { tag, items: [] }
    this.list.items.push(html)
  }

  private flushList() {
    if (!this.list) return
    const { tag, items } = this.list
    this.list = null
    this.blocks.push({
      html: `<${tag}>${items.map((item) => `<li>${item}</li>`).join('')}</${tag}>`,
      kind: 'list',
    })
  }

  finish(): Block[] {
    this.paragraph()
    this.flushList()
    return this.blocks
  }
}

/** A list item's or heading's blocks as one piece of inline HTML. */
function inline(blocks: Block[]): string {
  let html = ''
  let after: Block['kind'] | null = null
  for (const block of blocks) {
    const part = block.kind === 'block' ? block.html.replace(/<\/?h[1-6]>/g, '') : block.html
    html += block.kind !== 'list' && after && after !== 'list' ? `<br>${part}` : part
    after = block.kind
  }
  return html
}

function paste(doc: Document): Block[] {
  const styleOf = styleReader(styleRules(doc))

  // A <p> with no space after it (Google Docs, Word's "No Spacing") reads as a line.
  function isLine(el: HTMLElement): boolean {
    const margin = styleOf(el, 'marginBottom')
    return /MsoNoSpacing/.test(el.className) || (margin !== '' && parseFloat(margin) === 0)
  }

  function children(el: Element, flow: Flow, context: Context) {
    for (const child of Array.from(el.childNodes)) walk(child, flow, context)
  }

  function sub(el: Element, context: Context): string {
    const flow = new Flow()
    children(el, flow, context)
    return inline(flow.finish())
  }

  function list(el: HTMLElement, context: Context): string {
    const tag = el.tagName.toUpperCase() === 'OL' ? 'ol' : 'ul'
    const items: string[] = []
    for (const child of Array.from(el.childNodes)) {
      const childTag = child instanceof Element ? child.tagName.toUpperCase() : ''
      if (childTag === 'UL' || childTag === 'OL') {
        // A list straight inside a list belongs to the item before it.
        const nested = list(child as HTMLElement, context)
        if (nested && items.length > 0) items[items.length - 1] += nested
        else if (nested) items.push(nested)
      } else if (childTag === 'LI') {
        const item = sub(child as Element, contextOf(child as HTMLElement, 'LI', context, styleOf))
        if (item) items.push(item)
      } else if (hasText(child)) {
        const flow = new Flow()
        walk(child, flow, context)
        const item = inline(flow.finish())
        if (item) items.push(item)
      }
    }
    return items.length > 0
      ? `<${tag}>${items.map((item) => `<li>${item}</li>`).join('')}</${tag}>`
      : ''
  }

  function walk(node: Node, flow: Flow, context: Context) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? ''
      if (!context.pre) return flow.text(text, context)
      text.split(/\r?\n/).forEach((part, index) => {
        if (index > 0) flow.br()
        flow.text(part, context)
      })
      return
    }
    if (!(node instanceof Element)) return
    const el = node as HTMLElement
    const tag = el.tagName.toUpperCase()
    const style = el.getAttribute('style') ?? ''
    if (
      SKIP.test(tag) ||
      el.hidden ||
      styleOf(el, 'display') === 'none' ||
      /mso-list:\s*ignore|mso-hide:\s*all/i.test(style)
    )
      return
    const own = contextOf(el, tag, context, styleOf)

    if (tag === 'BR') return flow.br()
    if (tag === 'HR') return flow.paragraph()

    if (/^H[1-6]$/.test(tag)) {
      const html = sub(el, own)
      const level = Math.min(Number(tag[1]), 3)
      if (html) flow.add(`<h${level}>${html}</h${level}>`, 'block')
      return
    }

    if (tag === 'UL' || tag === 'OL') {
      const html = list(el, context)
      if (html) flow.add(html, 'list')
      return
    }

    // Word writes a list as paragraphs, each with its bullet or number in a
    // span marked mso-list:Ignore (skipped above).
    if (tag === 'P' && /mso-list:/i.test(style)) {
      const marker = Array.from(el.querySelectorAll('span')).find((span) =>
        /mso-list:\s*ignore/i.test(span.getAttribute('style') ?? ''),
      )
      const ordered = /^\s*([0-9]+|[a-z]{1,4})[.)]/i.test(marker?.textContent ?? '')
      const html = sub(el, own)
      if (html) flow.listItem(ordered ? 'ol' : 'ul', html)
      return
    }

    if (tag === 'TD' || tag === 'TH') {
      children(el, flow, own)
      flow.text(' ', own)
      return
    }

    const holdsBlocks = Array.from(el.children).some((child) =>
      BLOCKISH.test(child.tagName.toUpperCase()),
    )
    if (CONTAINER.test(tag) || ((LINE.test(tag) || tag === 'P' || tag === 'LI') && holdsBlocks)) {
      flow.endLine()
      children(el, flow, own)
      flow.endLine()
      return
    }

    if (LINE.test(tag) || (tag === 'P' && isLine(el))) {
      flow.endLine()
      // An empty line is a blank line between paragraphs.
      if (!hasText(el)) return flow.paragraph()
      children(el, flow, own)
      flow.endLine()
      return
    }

    if (tag === 'P' || tag === 'LI' || tag === 'PRE') {
      flow.paragraph()
      children(el, flow, own)
      flow.paragraph()
      return
    }

    // Inline: spans, <b>, <a>, <font>, Word's <o:p> and the rest.
    children(el, flow, own)
  }

  const flow = new Flow()
  walk(doc.body, flow, ROOT)
  return flow.finish()
}

/**
 * The blocks as editor HTML. One paragraph goes in as its lines, into the
 * paragraph at the cursor, so it keeps the spaces the copy began or ended
 * with (lines are trimmed, and the HTML's own edges are often source layout,
 * so they're read from the plain-text copy).
 */
function toHtml(blocks: Block[], plain = ''): string {
  if (blocks.length === 1 && blocks[0]!.kind === 'text') {
    const lead = /^[ \t]/.test(plain) ? ' ' : ''
    const trail = /[ \t]$/.test(plain) ? ' ' : ''
    return lead + blocks[0]!.html + trail
  }
  return blocks
    .map((block) => (block.kind === 'text' ? `<p>${block.html}</p>` : block.html))
    .join('')
}

/** Pasted HTML, with the formatting the editor can show. `plain` is the clipboard's text copy. */
function pasteHtml(html: string, plain = ''): string {
  return toHtml(paste(new DOMParser().parseFromString(html, 'text/html')), plain)
}

/** Pasted plain text: each line a line, and a blank line between paragraphs. */
function pasteText(text: string): string {
  const flow = new Flow()
  const context = { ...ROOT, pre: true }
  text.split(/\r?\n/).forEach((line, index) => {
    if (index > 0) flow.br()
    flow.text(line, context)
  })
  return toHtml(flow.finish())
}

export { pasteHtml, pasteText }
