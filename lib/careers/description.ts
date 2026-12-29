import { safeHtml } from '@/lib/safe-html'

/** A paragraph that is one short run of bold text, as `safeHtml` writes it. */
const BOLD_LINE = /<(p|div)>\s*<(strong|b)>([^<]{1,80})<\/\2>\s*(?:<br>)?\s*<\/\1>/g

/**
 * A job description for the public page, cleaned. People often write a heading
 * as a line of bold text, so one of those becomes a real heading: it gets a
 * heading's space, and screen readers can jump to it. A bold sentence stays.
 */
function descriptionHtml(html: string): string {
  return safeHtml(html).replace(BOLD_LINE, (line, _block, _bold, text: string) =>
    /[.,;]\s*$/.test(text) || !text.trim() ? line : `<h2>${text}</h2>`,
  )
}

export { descriptionHtml }
