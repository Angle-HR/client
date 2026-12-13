'use client'

import { useState } from 'react'

import { Avatar } from '@/components/ui/avatar'
import { EventRow, type EventAttendee } from '@/components/ui/event-row'

const photo = (name: string) => (
  <Avatar size={24} circular type="image-border" src={`/dashboard/avatars/${name}.png`} alt="" />
)

const ATTENDEES: EventAttendee[] = [
  {
    id: 'sofia',
    name: 'Sofia Martinez',
    role: 'Candidate',
    avatar: <Avatar size={24} text="S" colour="green" aria-hidden />,
    reply: 'awaiting',
  },
  { id: 'owen', name: 'Owen Reid', role: 'Organiser', avatar: photo('owen'), reply: 'accepted' },
  {
    id: 'dylan',
    name: 'Dylan',
    role: 'Product team',
    avatar: photo('dylan'),
    reply: 'accepted',
  },
]

// Fixed, so the example always reads the same. Leave `now` out in the app.
const NOW = new Date('2026-12-08T09:00:00Z')

export default function EventRowOverview() {
  const [message, setMessage] = useState('')
  const [cancelled, setCancelled] = useState(false)
  const shared = {
    timeZone: 'Europe/London',
    now: NOW,
    onEdit: () => setMessage('Edit opened'),
    onCopyLink: () => setMessage('Meeting link copied'),
    onSendReminder: () => setMessage('Reminder sent'),
  }
  return (
    <div className="flex w-[838px] max-w-full flex-col gap-[6px] pb-[40px]">
      <EventRow
        {...shared}
        title="Second stage interview with Sofia Martinez"
        startsAt="2026-12-11T11:45:00Z"
        endsAt="2026-12-11T13:00:00Z"
        status={cancelled ? 'cancelled' : 'awaiting'}
        meetingUrl="https://meet.google.com/xyz-abcd-efg"
        attendees={ATTENDEES}
        description="Quick chat about your background and what you are looking for next."
        onCancelEvent={() => {
          setCancelled(true)
          setMessage('Event cancelled')
        }}
      />
      <EventRow
        {...shared}
        title="Portfolio review with Alice Okafor"
        startsAt="2026-12-09T10:00:00Z"
        endsAt="2026-12-09T10:45:00Z"
        status="accepted"
        meetingUrl="https://meet.google.com/abc-defg-hij"
        attendees={ATTENDEES.slice(1)}
        onCancelEvent={() => setMessage('Event cancelled')}
      />
      <p role="status" className="h-[20px] pl-[8px] text-body-xs text-text-tertiary">
        {message}
      </p>
    </div>
  )
}
