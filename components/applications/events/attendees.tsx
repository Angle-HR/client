'use client'

import { useMemo, useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  IconButton,
  ListItemDefault,
  ListItemSelected,
  TextButton,
  UserChip,
} from '@/components/ui'
import { AttendeeAvatar } from '@/components/ui/event-row'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { colourFor } from '@/lib/jobs/api'

import { useAnchor } from './pickers'

import type { JobManager } from '@/lib/jobs/types'

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/

interface AttendeesFieldProps {
  organizer: JobManager
  /** Left out of an internal meeting. */
  candidateName?: string
  /** The team, without the organizer. */
  people: ReadonlyArray<JobManager>
  memberIds: ReadonlyArray<string>
  guests: ReadonlyArray<string>
  /** Whether people outside the company can be asked, by email. */
  canInvite: boolean
  onMembers: (ids: string[]) => void
  onGuests: (emails: string[]) => void
}

function AddMenu({
  people,
  memberIds,
  guests,
  canInvite,
  onToggle,
  onInvite,
}: {
  people: ReadonlyArray<JobManager>
  memberIds: ReadonlyArray<string>
  guests: ReadonlyArray<string>
  canInvite: boolean
  onToggle: (id: string) => void
  onInvite: (email: string) => void
}): ReactElement {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const shown = term
    ? people.filter((person) => `${person.name} ${person.email ?? ''}`.toLowerCase().includes(term))
    : people
  // A teammate's own address picks them, so it's never a guest's.
  const invite =
    canInvite &&
    EMAIL.test(term) &&
    !guests.includes(term) &&
    !people.some((person) => person.email?.toLowerCase() === term)

  return (
    <FloatingInput
      width={244}
      maxHeight={260}
      search={
        <FloatingInputSearch
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={canInvite ? 'Search team or enter email' : 'Search team'}
          aria-label={canInvite ? 'Search the team or enter an email' : 'Search the team'}
          autoFocus
        />
      }
      listProps={{ 'aria-label': 'Add attendee', 'aria-multiselectable': true }}
    >
      <FloatingInputSection>
        {shown.map((person) => (
          <ListItemSelected
            key={person.id}
            mainText={person.name}
            icon={<PersonAvatar person={person} size={16} />}
            selected={memberIds.includes(person.id ?? '')}
            onClick={() => onToggle(person.id ?? '')}
          />
        ))}
        {invite ? (
          <ListItemDefault
            mainText={`Invite ${term}`}
            icon={<DashboardIcon name="user-plus-solid" size={14} />}
            onClick={() => onInvite(term)}
          />
        ) : null}
        {shown.length === 0 && !invite ? (
          <ListItemDefault withIcon={false} mainText="No matches" disabled />
        ) : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

function Row({
  person,
  subText,
  invited = false,
  onRemove,
}: {
  person: Pick<JobManager, 'name' | 'colour' | 'avatarUrl'>
  subText?: string
  /** Asked, and yet to answer: Figma's yellow ? on the avatar. */
  invited?: boolean
  onRemove?: () => void
}): ReactElement {
  return (
    <li className="group/attendee flex h-[24px] items-center gap-[8px]">
      <UserChip
        name={person.name}
        subText={subText}
        avatar={
          <AttendeeAvatar
            avatar={<PersonAvatar person={person} size={24} circular />}
            reply={invited ? 'awaiting' : undefined}
          />
        }
      />
      {onRemove ? (
        // Not in Figma, where the list's tick is the only way to take someone off.
        <span className="inline-flex transition-opacity duration-100 ease-figma-out group-has-focus-visible/attendee:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/attendee:opacity-100">
          <IconButton
            variant="light-w-hover"
            size="sm"
            aria-label={`Remove ${person.name}`}
            onClick={onRemove}
            icon={<DashboardIcon name="x-mark-solid" size={14} />}
          />
        </span>
      ) : null}
    </li>
  )
}

/** Who is coming, and Add attendee (Figma 12289:172821). */
function AttendeesField({
  organizer,
  candidateName,
  people,
  memberIds,
  guests,
  canInvite,
  onMembers,
  onGuests,
}: AttendeesFieldProps): ReactElement {
  const { button, anchor, toggle, close } = useAnchor<HTMLButtonElement>()
  const members = useMemo(
    () => people.filter((person) => memberIds.includes(person.id ?? '')),
    [people, memberIds],
  )

  return (
    <div className="flex flex-col items-start gap-[20px] py-[14px]">
      <p className="pl-[3px] text-body-xs text-trim-cap text-text-tertiary">Attendees</p>
      <ul className="flex max-w-full flex-col gap-[16px] pl-[3px]">
        <Row person={organizer} subText="Organizer" />
        {candidateName ? (
          <Row person={{ name: candidateName, colour: 'green' as const }} subText="Candidate" />
        ) : null}
        {members.map((person) => (
          <Row
            key={person.id}
            person={person}
            subText={person.team}
            invited
            onRemove={() => onMembers(memberIds.filter((id) => id !== person.id))}
          />
        ))}
        {guests.map((email) => (
          <Row
            key={email}
            person={{ name: email, colour: colourFor(email) }}
            subText="Invited"
            invited
            onRemove={() => onGuests(guests.filter((item) => item !== email))}
          />
        ))}
      </ul>
      <TextButton
        ref={button}
        size="lg"
        wrapped
        underline="never"
        className="aria-expanded:bg-bg-transparent-light aria-expanded:text-text-primary"
        iconLeft={<DashboardIcon name="plus-solid" size={12} />}
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        onClick={toggle}
      >
        Add attendee
      </TextButton>
      {anchor ? (
        <Floating
          anchor={anchor}
          // Figma opens it upwards, clear of the form's footer.
          place={(size) => ({
            top: Math.max(8, anchor.top - 6 - size.height),
            left: clampLeft(anchor.left, size.width),
            above: true,
          })}
          onClose={close}
          focusFirstItem={false}
          inside={[button]}
          returnFocus={() => button.current}
        >
          <AddMenu
            people={people}
            memberIds={memberIds}
            guests={guests}
            canInvite={canInvite}
            onToggle={(id) =>
              onMembers(
                memberIds.includes(id)
                  ? memberIds.filter((item) => item !== id)
                  : [...memberIds, id],
              )
            }
            onInvite={(email) => {
              onGuests([...guests, email])
              close()
            }}
          />
        </Floating>
      ) : null}
    </div>
  )
}

export { AttendeesField }
