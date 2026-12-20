'use client'

// The event row's statuses and the ways its line can start, as in Figma's
// notes beside the component (12347:102079 and 12347:102100).
import { EventRow, type EventStatus } from '@/components/ui/event-row'

import { StateTable } from './state-table'

const NOW = new Date('2026-12-08T09:00:00Z')

const ROWS: { label: string; date: string; status: EventStatus }[] = [
  { label: 'Today', date: '2026-12-08', status: 'accepted' },
  { label: 'Tomorrow', date: '2026-12-09', status: 'awaiting' },
  { label: 'This year', date: '2026-12-11', status: 'cancelled' },
  { label: 'Another year', date: '2027-12-11', status: 'accepted' },
]

function EventRowStates() {
  return (
    <StateTable
      columns={['Row']}
      rows={ROWS.map(({ label, date, status }) => ({
        label,
        cells: [
          <div key={label} className="w-[440px]">
            <EventRow
              title="Interview with Sofia Martinez"
              startsAt={`${date}T11:45:00Z`}
              endsAt={`${date}T13:00:00Z`}
              timeZone="Europe/London"
              now={NOW}
              status={status}
            />
          </div>,
        ],
      }))}
      caption="Each way the line starts, with the three statuses."
    />
  )
}

export { EventRowStates }
