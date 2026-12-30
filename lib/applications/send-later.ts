/**
 * When a scheduled email goes: the quick times in the composer's Schedule menu,
 * and what the server accepts (a minute to 90 days ahead).
 */
import { browserZone, formatInterviewStart, zonedToIso } from '@/lib/applications/time'

/** The instant it goes, and the time zone it was picked in. */
interface SendTime {
  at: string
  zone: string
}

interface SendPreset {
  key: string
  label: string
  at: string
}

const MINUTE = 60_000
const LONGEST_WAIT = 90 * 24 * 60 * MINUTE

/** Tomorrow at 09:00 and 13:00, and the Monday after at 09:00, on the person's own clock. */
function sendPresets(now = new Date()): SendPreset[] {
  const at = (days: number, hour: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour).toISOString()
  // On a Sunday tomorrow is Monday, so it's the one after.
  const toMonday = (8 - now.getDay()) % 7 || 7
  return [
    { key: 'morning', label: 'Tomorrow morning', at: at(1, 9) },
    { key: 'afternoon', label: 'Tomorrow afternoon', at: at(1, 13) },
    { key: 'monday', label: 'Monday morning', at: at(toMonday === 1 ? 8 : toMonday, 9) },
  ]
}

/** What is wrong with a time, or '' when the server would take it. */
function sendTimeProblem(at: string, now = Date.now()): string {
  const wait = Date.parse(at) - now
  if (Number.isNaN(wait)) return 'Pick a date and a time.'
  if (wait < MINUTE) return 'That time has passed. Pick a later one.'
  if (wait > LONGEST_WAIT) return 'Pick a time in the next 90 days.'
  return ''
}

/** "Thu 31 Dec at 09:00", with the city when it isn't the person's own time zone. */
function sendTimeLabel({ at, zone }: SendTime): string {
  const label = formatInterviewStart(at, zone)
  if (!label || zone === browserZone()) return label
  return `${label}, ${zone.split('/').pop()!.replaceAll('_', ' ')}`
}

/** The instant a day (yyyy-mm-dd) and a clock (HH:mm) are in a zone; '' until both are there. */
function sendTimeAt(day: string, clock: string, zone: string): string {
  return day && clock ? zonedToIso(`${day}T${clock}`, zone) : ''
}

export { sendPresets, sendTimeAt, sendTimeLabel, sendTimeProblem }
export type { SendPreset, SendTime }
