interface EventTime {
  /** "Dec", for the date tile. */
  month: string
  /** "11", for the date tile. */
  day: string
  /** "Today", "Tomorrow", "Fri", or "DEC 11, 2027" in another year. */
  when: string
  /** "11:45am - 1:00pm". */
  time: string
  /** "1hr 15 min". */
  duration: string
}

function partsIn(date: Date, timeZone?: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ''
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    weekday: get('weekday'),
    clock: `${get('hour')}:${get('minute')}${get('dayPeriod').toLowerCase()}`,
  }
}

/** The calendar day as a number of days, so days can be compared across months and clock changes. */
function dayNumber(date: Date, timeZone?: string): number {
  const { year, month, day } = partsIn(date, timeZone)
  return Date.parse(`${month} ${day}, ${year} UTC`) / 86_400_000
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours ? `${hours}hr` : '', rest || !hours ? `${rest} min` : ''].filter(Boolean).join(' ')
}

/** An event's date and time as Figma writes them, on the clock of `timeZone` (the browser's by default). */
function formatEventTime(start: Date, end: Date, now: Date, timeZone?: string): EventTime {
  const from = partsIn(start, timeZone)
  const away = dayNumber(start, timeZone) - dayNumber(now, timeZone)
  const when =
    away === 0
      ? 'Today'
      : away === 1
        ? 'Tomorrow'
        : from.year !== partsIn(now, timeZone).year
          ? `${from.month.toUpperCase()} ${from.day}, ${from.year}`
          : from.weekday
  return {
    month: from.month,
    day: from.day,
    when,
    time: `${from.clock} - ${partsIn(end, timeZone).clock}`,
    duration: formatDuration(Math.max(0, Math.round((end.getTime() - start.getTime()) / 60_000))),
  }
}

export { formatEventTime }
export type { EventTime }
