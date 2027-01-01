'use client'

import { useRef, useState, type ReactElement } from 'react'

import { PeopleList, type ReviewerOption } from '@/components/applications/reviewers-picker'
import { useMenuChanges, type MenuChange } from '@/components/applications/use-menu-changes'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, toAnchor, underOrOver, type AnchorRect } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Avatar, AvatarStack } from '@/components/ui'
import { useCloseOnLeave } from '@/components/ui/shared/use-close-on-leave'
import { HoverTooltip } from '@/components/ui/tooltip'
import { useAssignees } from '@/lib/applications/assignees'
import { firstName } from '@/lib/applications/stages'

import type { JobToastState } from '@/components/jobs/job-toast'

interface AssignedPeopleProps {
  jobId: string
  appId: string
  /** Who the server has on them, longest there first. Undefined where it keeps none. */
  assigneeIds?: readonly string[]
  candidateName: string
  /** Everyone who can be assigned: the workspace's people. */
  people: ReviewerOption[]
  /** False for people who can't act on this job's applications: the faces show, the plus doesn't. */
  canAssign: boolean
  /** Says who was assigned or taken off once the list closes, with Undo. */
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
  onError?: (cause: unknown) => void
}

/**
 * The panel's Assigned people. Figma 10670:729761: a 20px avatar stack, faces
 * (photos with their hairline edge) 6px over each other, then the "more" tile
 * swapped for a blue plus (Icon, Blue, 14px plus), on top. Not in Figma: the
 * plus opens the people list the job header's team picker uses (10670:729493),
 * 2px under the plus, closing 500ms after the mouse leaves, as that one does;
 * each face names its person on hover. An older server has no assignees, so
 * there they are kept in this browser (see lib/applications/assignees).
 */
function AssignedPeople({
  jobId,
  appId,
  assigneeIds,
  candidateName,
  people,
  canAssign,
  onToast,
  onError,
}: AssignedPeopleProps): ReactElement | null {
  const { ids, setAssigned } = useAssignees(jobId, appId, assigneeIds, onError)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const open = anchor !== null
  const close = () => setAnchor(null)
  const leave = useCloseOnLeave(open, close, 500)

  // Not in Figma: every change to a candidate can be undone (the user's call, 30 Dec).
  const noteChange = useMenuChanges(open, appId, (changes: MenuChange<ReviewerOption>[]) => {
    const [first] = changes
    const to = firstName(candidateName)
    const who = changes.length === 1 ? first!.item.name : `${changes.length} people`
    onToast?.({
      kind: 'done',
      message: changes.some(({ on }) => on !== first!.on)
        ? `Assigned people updated for ${to}`
        : `${who} ${first!.on ? 'assigned to' : 'unassigned from'} ${to}`,
      onUndo: () => changes.forEach(({ item, on }) => setAssigned(item.id, !on)),
    })
  })

  // Someone no longer in the workspace drops out of the stack.
  const assigned = ids.flatMap((id) => people.filter((person) => person.id === id))
  if (!canAssign && assigned.length === 0) return null

  function toggle(id: string) {
    const next = !ids.includes(id)
    const person = people.find((one) => one.id === id)
    setAssigned(id, next)
    if (person) noteChange(person, next)
  }

  const names = assigned.map((person) => person.name).join(', ')

  return (
    <>
      <AvatarStack
        size={20}
        maxVisible={assigned.length}
        showOverflow={false}
        className="self-start"
        more={
          canAssign ? (
            <button
              ref={trigger}
              type="button"
              aria-label={assigned.length ? `Assigned: ${names}. Change assignees` : 'Add assignee'}
              aria-haspopup="listbox"
              aria-expanded={open}
              className="inline-flex cursor-pointer rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-text-tags-blue"
              {...leave}
              onClick={(event) => {
                if (open) close()
                else setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))
              }}
            >
              <Avatar
                size={20}
                circular
                type="icon"
                colour="blue"
                icon={<DashboardIcon name="plus-solid" size={14} />}
                aria-hidden="true"
              />
            </button>
          ) : undefined
        }
      >
        {assigned.map((person) => (
          <HoverTooltip key={person.id} label={person.name}>
            <span role="img" aria-label={person.name} className="inline-flex">
              <PersonAvatar person={person} size={20} circular />
            </span>
          </HoverTooltip>
        ))}
      </AvatarStack>
      {anchor ? (
        <Floating
          anchor={anchor}
          place={(size) => underOrOver(anchor, size, { gap: 2 })}
          inside={[trigger]}
          returnFocus={() => trigger.current}
          onClose={close}
          focusFirstItem={false}
        >
          {/* Boxless: it only listens for the mouse coming and going. */}
          <div className="contents" {...leave}>
            <PeopleList
              people={people}
              selectedIds={ids}
              onToggle={toggle}
              aria-label="Assignees"
            />
          </div>
        </Floating>
      ) : null}
    </>
  )
}

export { AssignedPeople }
export type { AssignedPeopleProps }
