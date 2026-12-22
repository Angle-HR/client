import type { DateParts, TimeParts } from '@/components/ui'

/** "09:30" on a 24-hour clock, or '' until the hour, minute and AM/PM are all there. */
function clockOf({ hour, minute, period }: TimeParts): string {
  if (!hour || !minute || !period) return ''
  const h = (Number(hour) % 12) + (period === 'PM' ? 12 : 0)
  return `${String(h).padStart(2, '0')}:${minute.padStart(2, '0')}`
}

function timePartsOf(clock: string): TimeParts {
  const match = /^(\d{2}):(\d{2})$/.exec(clock)
  if (!match) return { hour: '', minute: '', period: '' }
  const hour = Number(match[1])
  return {
    hour: String(hour % 12 || 12).padStart(2, '0'),
    minute: match[2]!,
    period: hour < 12 ? 'AM' : 'PM',
  }
}

/** "2026-12-01", or '' until the whole date is typed. */
function isoDateOf({ day, month, year }: DateParts): string {
  if (!day || !month || year.length !== 4) return ''
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

function datePartsOf(iso: string): DateParts {
  const [year = '', month = '', day = ''] = iso.slice(0, 10).split('-')
  return { day, month, year }
}

const minutesOf = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))

/** Minutes from one time to another the same day; midnight as an end is the day's end. */
function minutesBetween(from: string, to: string): number {
  if (!from || !to) return 0
  return (minutesOf(to) || 24 * 60) - minutesOf(from)
}

/** A time later the same day, stopping at midnight. */
function addMinutes(clock: string, minutes: number): string {
  const total = Math.min(minutesOf(clock) + minutes, 24 * 60) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export { addMinutes, clockOf, datePartsOf, isoDateOf, minutesBetween, timePartsOf }
