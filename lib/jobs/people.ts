import type { Job, JobManager } from './types'

/** "Alice", "Alice and Dylan", "Alice, Samantha and Dylan". */
function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * At most two names, for a label with little room: "Alice", "Alice and Dylan",
 * "Alice, Dylan and 1 other", "Alice, Dylan and 3 others".
 */
function shortNames(names: string[]): string {
  if (names.length <= 2) return listNames(names)
  const rest = names.length - 2
  return `${names[0]}, ${names[1]} and ${rest} ${rest === 1 ? 'other' : 'others'}`
}

/** Toast copy after assigning, in the designer's wording. */
function assignedMessage(jobs: Pick<Job, 'title'>[], people: JobManager[]): string {
  const titles = jobs.map((job) => job.title)
  const roles =
    titles.length <= 1
      ? (titles[0] ?? '')
      : `${titles.slice(0, -1).join(', ')}, and ${titles[titles.length - 1]}`
  return `The ${roles} role has been assigned to ${listNames(people.map((person) => person.name))}`
}

export { assignedMessage, listNames, shortNames }
