/** Saves text as a file on the person's computer. */
function download(filename: string, contents: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/** Saves a file the server hands over by link, such as a contract's PDF. */
async function downloadFrom(url: string, filename: string): Promise<void> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('The file could not be fetched')
  const local = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = local
  link.download = filename
  link.click()
  URL.revokeObjectURL(local)
}

export { download, downloadFrom }
