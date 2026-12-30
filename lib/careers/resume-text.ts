/**
 * The text of a CV a candidate picked, read in their browser: nothing is sent
 * anywhere to read it. PDF through pdf.js (already used for the candidate
 * panel's CV), DOCX and DOTX by unzipping word/document.xml.
 */

/** The line breaks pdf.js marks, so a CV's header lines stay apart. */
async function pdfText(data: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString()
  const document = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise
  const pages: string[] = []
  // The first two pages hold the contact details; the rest isn't used.
  for (let number = 1; number <= Math.min(document.numPages, 2); number += 1) {
    const page = await document.getPage(number)
    const content = await page.getTextContent()
    let text = ''
    for (const item of content.items) {
      if (!('str' in item)) continue
      text += item.str
      text += item.hasEOL ? '\n' : ''
    }
    pages.push(text)
  }
  await document.destroy()
  return pages.join('\n')
}

/** One file out of a zip, by name. Stored and deflated entries only, as Word writes them. */
async function zipEntry(data: ArrayBuffer, name: string): Promise<Uint8Array | null> {
  const view = new DataView(data)
  // The end-of-central-directory record is in the last 64 KB.
  let end = -1
  for (let at = data.byteLength - 22; at >= Math.max(0, data.byteLength - 65_557); at -= 1) {
    if (view.getUint32(at, true) === 0x06054b50) {
      end = at
      break
    }
  }
  if (end < 0) return null
  const entries = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const decoder = new TextDecoder()
  for (let index = 0; index < entries; index += 1) {
    if (view.getUint32(at, true) !== 0x02014b50) return null
    const method = view.getUint16(at + 10, true)
    const size = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const extraLength = view.getUint16(at + 30, true)
    const commentLength = view.getUint16(at + 32, true)
    const local = view.getUint32(at + 42, true)
    const entryName = decoder.decode(new Uint8Array(data, at + 46, nameLength))
    if (entryName === name) {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
      const bytes = new Uint8Array(data, start, size)
      if (method === 0) return bytes
      if (method !== 8) return null
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
      return new Uint8Array(await new Response(stream).arrayBuffer())
    }
    at += 46 + nameLength + extraLength + commentLength
  }
  return null
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

async function docxText(data: ArrayBuffer): Promise<string> {
  const xml = await zipEntry(data, 'word/document.xml')
  if (!xml) throw new Error('Not a Word document')
  return (
    new TextDecoder()
      .decode(xml)
      // A paragraph or line break ends a line; a tab is a space.
      .replace(/<\/w:p>|<w:br\s*\/>|<w:cr\s*\/>/g, '\n')
      .replace(/<w:tab\s*\/>/g, ' ')
      // Hyperlinks keep their text; the address is in another file.
      .replace(/<[^>]+>/g, '')
      .replace(/&(amp|lt|gt|quot|apos);/g, (_, entity: string) => ENTITIES[entity] ?? '')
      .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
  )
}

/** The CV's text. Throws when the file can't be read (a scan, a locked PDF, another format). */
async function resumeText(file: File): Promise<string> {
  const data = await file.arrayBuffer()
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return pdfText(data)
  if (name.endsWith('.docx') || name.endsWith('.dotx')) return docxText(data)
  throw new Error('Only PDF and Word files can be read')
}

export { docxText, resumeText, zipEntry }
