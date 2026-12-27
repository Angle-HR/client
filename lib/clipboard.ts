/**
 * Copies text that has yet to arrive. Safari lets a page write to the clipboard only while it handles
 * the click, so the copy starts at once and is handed the text when it comes.
 */
async function copyWhenReady(text: Promise<string>): Promise<void> {
  if (typeof ClipboardItem === 'undefined') {
    await navigator.clipboard.writeText(await text)
    return
  }
  const blob = text.then((value) => new Blob([value], { type: 'text/plain' }))
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })])
}

export { copyWhenReady }
