// A fixed locale, so the server and the browser print the same thing (no
// hydration mismatch): 1284 → "1,284".
const COUNT = new Intl.NumberFormat('en')

/** Not in Figma (its counts are short): group thousands with commas. */
function formatCount(value: number): string {
  return COUNT.format(value)
}

export { formatCount }
