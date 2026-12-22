/**
 * The one way the app writes dates and times, so a screen never mixes
 * "17 Dec 2026", "Dec 17, 2026 10:39 PM" and "12/31/26" (UK English, as the
 * £ salaries are). Months are built by hand because `Intl` writes September
 * as "Sept" in en-GB and the design uses three-letter months.
 *
 * Not in Figma, whose candidate panel draws US dates ("Oct 16, 2026 9:34 AM",
 * "12/12/25"): the user's call (22 Dec).
 */

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (n: number) => String(n).padStart(2, '0')

/** A Date from a Date, an ISO timestamp, or a yyyy-mm-dd day (read as that day, not UTC midnight). */
function toDate(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const day = CALENDAR_DATE.exec(value)
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** "01 Nov 2026", in the person's own time zone. '' when it isn't a date. */
function formatDate(value: string | Date): string {
  const date = toDate(value)
  if (!date) return ''
  return `${pad(date.getDate())} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

/** "22:39" on a 24-hour clock. */
function formatTime(value: string | Date): string {
  const date = toDate(value)
  return date ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : ''
}

/** "01 Nov 2026, 22:39". */
function formatDateTime(value: string | Date): string {
  const date = toDate(value)
  return date ? `${formatDate(date)}, ${formatTime(date)}` : ''
}

export { MONTHS, formatDate, formatDateTime, formatTime }
