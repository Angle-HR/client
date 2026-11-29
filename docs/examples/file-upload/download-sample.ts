// The docs have no real uploads, so downloading saves a small sample file
// under the file's name.
function downloadSample(name: string) {
  const text = name.endsWith('.csv')
    ? 'name,role,salary\nAda Obi,Designer,52000\nSam Otieno,Engineer,61000\n'
    : `Sample file standing in for ${name}.\n`
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name.endsWith('.csv') ? name : `${name}.txt`
  link.click()
  URL.revokeObjectURL(url)
}

export { downloadSample }
