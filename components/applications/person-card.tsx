'use client'

import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { clampLeft } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { ListItemContent, Slots, UserChip } from '@/components/ui'
import { Divider } from '@/components/ui/notification'
import { MENU_ENTER } from '@/components/ui/shared/menu-motion'

import type { PersonColour } from '@/lib/jobs/types'

interface PersonCardPerson {
  name: string
  colour: PersonColour
  avatarUrl?: string
  email?: string
  /** Their team in the company, such as "Design". */
  team?: string
  /** An IANA time zone, such as "Europe/London", for their local time. */
  timezone?: string
}

interface PersonCardProps {
  person: PersonCardPerson
  /** What the pointer rests on: the person's chip. */
  children: ReactNode
}

// Figma 12542:400816: 201px wide, its left edge 0.07px left of the chip and
// its top 2.44px under it.
const WIDTH = 201
const OFFSET = { x: -0.07, y: 2.44 }

/** Waits before opening, so passing over a name doesn't flash a card. */
const OPEN_DELAY = 400
/** Leaves time to move the pointer from the chip onto the card. */
const CLOSE_DELAY = 150

function localTime(timezone: string, now: Date): string | null {
  try {
    // 24-hour, as lib/dates writes times; the browser's own locale could say "10:39 PM".
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: timezone,
    }).format(now)
  } catch {
    // An unknown zone name: leave the row out rather than show a wrong time.
    return null
  }
}

/**
 * Figma's List Item/Default at 24px, at rest. Here it only shows a fact, so
 * it's the row's look without its option role, pointer or hover. The card's
 * instances set the main text to Body/xS (12px), not the component's Body/S.
 */
function InfoRow({
  icon,
  mainText,
  subText,
}: {
  icon: string
  mainText: string
  subText?: string
}): ReactElement {
  return (
    <div className="flex h-[24px] w-full items-center gap-[8px] rounded-sm-7 px-[6px]">
      <ListItemContent
        mainText={mainText}
        subText={subText}
        subTextAlignment={subText ? 'left' : 'none'}
        icon={<DashboardIcon name={icon} size={13} />}
        size={24}
        mainTextStyle="body-xs"
      />
    </div>
  )
}

/**
 * Who someone is, on hover. Figma 12542:400816: a large-shadow Slots panel
 * holding their UserChip (name over email), a hairline Divider, then their
 * local time and team as 24px list rows. Rows with no data are left out.
 */
function PersonCard({ person, children }: PersonCardProps): ReactElement {
  const triggerRef = useRef<HTMLSpanElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const [now, setNow] = useState(() => new Date())

  const open = position !== null

  function cancel(): void {
    clearTimeout(timer.current)
  }

  function show(): void {
    cancel()
    timer.current = setTimeout(() => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      setNow(new Date())
      setPosition({
        top: rect.bottom + OFFSET.y,
        left: clampLeft(rect.left + OFFSET.x, WIDTH),
      })
    }, OPEN_DELAY)
  }

  function hide(): void {
    cancel()
    timer.current = setTimeout(() => setPosition(null), CLOSE_DELAY)
  }

  useEffect(() => cancel, [])

  // While open, keep the clock right and close on scroll, Escape or resize.
  useEffect(() => {
    if (!open) return undefined
    const tick = setInterval(() => setNow(new Date()), 30_000)
    const close = (): void => setPosition(null)
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('keydown', onKey)
    return () => {
      clearInterval(tick)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const time = person.timezone ? localTime(person.timezone, now) : null

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex min-w-0"
        onPointerEnter={show}
        onPointerLeave={hide}
      >
        {children}
      </span>
      {open
        ? createPortal(
            <div
              role="tooltip"
              data-person-card=""
              className={`fixed z-50 origin-top-left ${MENU_ENTER}`}
              style={{ top: position.top, left: position.left, width: WIDTH }}
              onPointerEnter={cancel}
              onPointerLeave={hide}
            >
              <Slots shadow="large" background="neutral">
                <div className="flex flex-col gap-[3px] p-[3px]">
                  <div className="flex flex-col gap-[10px] px-[1px] py-[3px]">
                    <UserChip
                      name={person.name}
                      subText={person.email}
                      avatar={<PersonAvatar person={person} size={24} circular />}
                    />
                    {person.team || time ? <Divider width="hairline" /> : null}
                  </div>
                  {/* Figma's order: local time first, then team, both with
                      solid icons. */}
                  {time ? (
                    <InfoRow icon="clock-solid" mainText={time} subText="local time" />
                  ) : null}
                  {person.team ? <InfoRow icon="user-group-solid" mainText={person.team} /> : null}
                </div>
              </Slots>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

export { PersonCard }
export type { PersonCardPerson, PersonCardProps }
