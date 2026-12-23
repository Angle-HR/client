'use client'

import { useRef, useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor, type AnchorRect } from '@/components/jobs/floating'
import { ManagersChip } from '@/components/jobs/managers-chip'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { ListItemDefault, ListItemSelected } from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { listNames } from '@/lib/jobs/people'

import type { JobManager } from '@/lib/jobs/types'

interface ManagersPickerProps {
  /** The job's managers, drawn on the chip. */
  managers: JobManager[]
  /** Everyone who could manage a job: the workspace's people. */
  people: ReadonlyArray<JobManager>
  /** The job's creator, who has access already (the API refuses them as a member). */
  creatorId?: string
  /** Someone ticked in the list, to manage the job too. */
  onAdd: (person: JobManager) => void
  /** Someone unticked. Without it a ticked row can't be unticked. */
  onRemove?: (person: JobManager) => void
  /** "Invite new team members" picked: the list has closed, and the invite modal opens. */
  onInvite?: () => void
}

/** The same person, by id when both have one, else by name. */
const samePerson = (a: JobManager, b: JobManager) =>
  a.id && b.id ? a.id === b.id : a.name === b.name

/**
 * The "Managed by" chip and the list it opens. Figma: 7964:212978, where the
 * design system's Floating Input (246px: search, the people, then an "Add"
 * section with "Invite new team members") sits 4.5px under the chip and 4px
 * left of it.
 *
 * Everyone is listed on Figma's List Item / Selected rows (7964:212981): a
 * check at the end of each person who manages the job. Picking someone adds
 * them; picking a checked person takes them off (the user's call, 20 Dec;
 * Figma has no prototype for it). The list stays open for several changes in
 * a row. The job's creator isn't listed: they always have access, and the API
 * refuses them as a team member.
 */
function ManagersPicker({
  managers,
  people,
  creatorId,
  onAdd,
  onRemove,
  onInvite,
}: ManagersPickerProps): ReactElement | null {
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const [query, setQuery] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const open = anchor !== null

  const term = query.trim().toLowerCase()
  const notCreator = (person: JobManager) => !(creatorId && person.id === creatorId)
  // Managers missing from the people list still show, first, so they can be unticked.
  const everyone = [
    ...managers.filter(
      (manager) => notCreator(manager) && !people.some((person) => samePerson(person, manager)),
    ),
    ...people.filter(notCreator),
  ]
  const shown = term
    ? everyone.filter((person) => person.name.toLowerCase().includes(term))
    : everyone
  const manages = (person: JobManager) => managers.some((manager) => samePerson(manager, person))

  function close() {
    setAnchor(null)
    setQuery('')
  }

  // Nobody left on the chip: nothing to show once the list is shut. While it
  // is open the (empty) trigger stays, so the list does too.
  if (managers.length === 0 && !open) return null

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Managed by ${listNames(managers.map((manager) => manager.name))}. Add a manager`}
        onClick={(event) => {
          if (open) close()
          else setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
        }}
        // Not in Figma: a keyboard focus ring, as on the other clickable chips.
        className="group/managers inline-flex max-w-full min-w-0 rounded-sm-7 outline-none focus-visible:outline-1 focus-visible:outline-bg-selection-controls-selected focus-visible:outline-solid"
      >
        <ManagersChip managers={managers} hoverable />
      </button>
      {anchor ? (
        <Floating
          anchor={anchor}
          // Figma: the panel at x 724 and y 344.5 against the chip's 728 and 340
          // (its bottom). Not in Figma: on a narrow screen it stays 8px inside
          // the window.
          place={(size) => ({
            top: anchor.bottom + 4.5,
            left: clampLeft(anchor.left - 4, size.width),
          })}
          onClose={close}
          inside={[trigger]}
          returnFocus={() => trigger.current}
          focusFirstItem={false}
        >
          <FloatingInput
            width={246}
            // The panel is portalled, but its clicks still bubble up the React
            // tree to the table row, which would open the job.
            onClick={(event) => event.stopPropagation()}
            search={
              <FloatingInputSearch
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search…"
                aria-label="Search people"
                autoFocus
              />
            }
            listProps={{ 'aria-label': 'Managed by', 'aria-multiselectable': true }}
          >
            {/* Figma: a bordered section without a title, 32px rows with 16px avatars. */}
            <FloatingInputSection border>
              {shown.map((person) => (
                <ListItemSelected
                  key={person.id ?? person.name}
                  mainText={person.name}
                  icon={<PersonAvatar person={person} size={16} />}
                  imageIcon
                  selected={manages(person)}
                  onClick={() => (manages(person) ? onRemove?.(person) : onAdd(person))}
                />
              ))}
              {shown.length === 0 ? (
                // Not in Figma: what the list says when there's nobody to show.
                <ListItemDefault
                  withIcon={false}
                  mainText={term ? 'No matches' : 'No one to add yet'}
                  disabled
                />
              ) : null}
            </FloatingInputSection>
            <FloatingInputSection title="Add">
              {/* Opens "Invite a new team member" (10910:443955). */}
              <ListItemDefault
                mainText="Invite new team members"
                icon={<DashboardIcon name="user-plus-solid" size={14} />}
                onClick={() => {
                  close()
                  onInvite?.()
                }}
              />
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

export { ManagersPicker }
export type { ManagersPickerProps }
