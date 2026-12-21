'use client'

import { useRef, useState, type MouseEvent } from 'react'

import { AccessMenu, AccessMenuItem, AccessMenuSection } from '@/components/jobs/create/access-menu'
import {
  ChangeAccessModal,
  ChangeEmailModal,
  RevokeAccessModal,
  RevokeInviteModal,
  who,
} from '@/components/jobs/create/permission-modals'
import { toAnchor, type AnchorRect } from '@/components/jobs/floating'
import { JobToast, type JobToastState } from '@/components/jobs/job-toast'
import { Avatar } from '@/components/ui/avatar'
import { TextButton } from '@/components/ui/button'
import { ListItemPermission, type PermissionStatus } from '@/components/ui/list'
import {
  LEVEL_MENU_LABEL,
  LEVEL_ROLE,
  MEMBER_MENUS,
  type AccessLevel,
  type AccessMember,
} from '@/lib/jobs/permissions-step'

// As Figma's dev-note sheet 9270:378362: Manage opens the person's menu, and
// each choice opens its confirm pop-up or toast. Nothing is saved here.

interface Person {
  id: string
  name?: string
  email: string
  status: PermissionStatus
  level: AccessLevel
}

const PEOPLE: Person[] = [
  { id: '1', name: 'Alice Okafor', email: 'alice@openhr.com', status: 'active', level: 'manage' },
  { id: '2', name: 'Alice Okafor', email: 'alice@openhr.com', status: 'invited', level: 'review' },
  { id: '3', name: 'Alice Okafor', email: 'alice@openhr.com', status: 'declined', level: 'view' },
  { id: '4', email: 'tunde@openhr.com', status: 'invited', level: 'view' },
  { id: '5', email: 'tunde@openhr.com', status: 'declined', level: 'view' },
]

// The menu lists levels in the design's order.
const MENU_LEVELS: AccessLevel[] = ['view', 'review', 'manage']

type Dialog =
  | { kind: 'level'; person: Person; level: AccessLevel }
  | { kind: 'revoke-access'; person: Person }
  | { kind: 'change-email'; person: Person }
  | { kind: 'revoke-invite'; person: Person }

const asMember = (person: Person): AccessMember => ({
  userId: person.id,
  name: person.name ?? '',
  email: person.email,
  role: LEVEL_ROLE[person.level],
})

export default function ListItemPermissionOverview() {
  const [people, setPeople] = useState(PEOPLE)
  const [menu, setMenu] = useState<{ id: string; anchor: AnchorRect } | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [toast, setToast] = useState<JobToastState | null>(null)
  // A new id per toast restarts its timer, even for the same message.
  const toastCount = useRef(0)
  const showToast = (next: Omit<JobToastState, 'id'>) =>
    setToast({ ...next, id: ++toastCount.current })

  const avatar = (
    <Avatar size={20} circular type="image-border" src="/dashboard/avatars/alice.png" alt="" />
  )
  const open = people.find((person) => person.id === menu?.id)

  function toggle(id: string, event: MouseEvent<HTMLButtonElement>) {
    const anchor = toAnchor(event.currentTarget.getBoundingClientRect())
    setMenu((current) => (current?.id === id ? null : { id, anchor }))
  }

  function remove(person: Person) {
    setPeople((list) => list.filter((p) => p.id !== person.id))
    setDialog(null)
  }

  function act(person: Person, action: string) {
    setMenu(null)
    if (action === 'revoke-access') setDialog({ kind: 'revoke-access', person })
    else if (action === 'revoke-invite') setDialog({ kind: 'revoke-invite', person })
    else if (action === 'change-email') setDialog({ kind: 'change-email', person })
    else if (action === 'resend-invite') showToast({ kind: 'done', message: 'Invite resent' })
  }

  return (
    <div className="flex w-[560px] max-w-full flex-col">
      {people.map((person) => (
        <ListItemPermission
          key={person.id}
          name={person.name}
          email={person.email}
          avatar={person.name ? avatar : undefined}
          status={person.status}
          // Figma draws Manage on every row; the menu's tick shows the level.
          actionLabel={person.status === 'declined' ? 'Options' : 'Manage'}
          actionProps={{ 'aria-haspopup': 'menu', 'aria-expanded': menu?.id === person.id }}
          onAction={(event) => toggle(person.id, event)}
        />
      ))}
      {people.length < PEOPLE.length ? (
        <div className="pt-[8px]">
          <TextButton onClick={() => setPeople(PEOPLE)}>Reset example</TextButton>
        </div>
      ) : null}

      {open && menu ? (
        <AccessMenu
          label={`Access for ${open.name ?? open.email}`}
          anchor={menu.anchor}
          onClose={() => setMenu(null)}
        >
          {MEMBER_MENUS[open.status].levels ? (
            <AccessMenuSection border>
              {MENU_LEVELS.map((level) => (
                <AccessMenuItem
                  key={level}
                  label={LEVEL_MENU_LABEL[level]}
                  checked={open.level === level}
                  onSelect={() => {
                    setMenu(null)
                    if (level !== open.level) setDialog({ kind: 'level', person: open, level })
                  }}
                />
              ))}
            </AccessMenuSection>
          ) : null}
          {MEMBER_MENUS[open.status].groups.map((group, index, groups) => (
            <AccessMenuSection key={index} title={group.heading} border={index < groups.length - 1}>
              {group.actions.map((item) => (
                <AccessMenuItem
                  key={item.action}
                  label={item.label}
                  danger={item.danger}
                  onSelect={() => act(open, item.action)}
                />
              ))}
            </AccessMenuSection>
          ))}
        </AccessMenu>
      ) : null}

      {dialog?.kind === 'level' ? (
        <ChangeAccessModal
          who={who(asMember(dialog.person))}
          level={dialog.level}
          busy={false}
          onConfirm={() => {
            setPeople((list) =>
              list.map((p) => (p.id === dialog.person.id ? { ...p, level: dialog.level } : p)),
            )
            setDialog(null)
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'revoke-access' ? (
        <RevokeAccessModal
          member={asMember(dialog.person)}
          busy={false}
          onConfirm={() => remove(dialog.person)}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'revoke-invite' ? (
        <RevokeInviteModal
          who={dialog.person.name ?? dialog.person.email}
          busy={false}
          onConfirm={() => remove(dialog.person)}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'change-email' ? (
        <ChangeEmailModal
          email={dialog.person.email}
          busy={false}
          onSave={() => {
            setDialog(null)
            showToast({
              kind: 'done',
              message: 'Verification mail sent',
              detail: 'The email will be changed once verified',
            })
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}

      {toast ? <JobToast toast={toast} onDismiss={() => setToast(null)} /> : null}
    </div>
  )
}
