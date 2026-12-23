/** Whether two values hold the same plain data: text, numbers, lists and objects, in the same order. */
function isSameData(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

export { isSameData }
