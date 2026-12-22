'use client'

import { useState, type MouseEvent, type ReactNode } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { AccessMenu, AccessMenuItem, AccessMenuSection } from '@/components/jobs/create/access-menu'
import { toAnchor } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  AvatarIcon,
  Button,
  Divider,
  ListItemPermission,
  TextButton,
  UserChip,
} from '@/components/ui'
import { colourFor } from '@/lib/jobs/api'
import {
  COLLAPSED_ROWS,
  LEVEL_MENU_LABEL,
  MEMBER_MENUS,
  levelOfRole,
  memberButtonLabel,
  visibleRows,
} from '@/lib/jobs/permissions-step'

import type { AnchorRect } from '@/components/jobs/floating'
import type {
  AccessLevel,
  AccessMember,
  MemberAction,
  MemberState,
} from '@/lib/jobs/permissions-step'
import type { JobManager } from '@/lib/jobs/types'

/**
 * The body of the Permissions step of job creation. Figma: "Permissions"
 * 9270:376943, with the expanded and menu states in 9270:377592 and 9270:377732.
 *
 * The page owns the data and the modals; this draws the sections and the
 * menus, and reports what the person chose.
 */

type GeneralAccess = 'restricted' | AccessLevel

/** An email sent this session: a company invite, not yet on the job. */
interface InvitedPerson {
  email: string
  level: AccessLevel
}

/** What an invited person's menu can do besides change their level. */
type InviteAction = Exclude<MemberAction, 'revoke-access'>

/** The order the menus list the levels in: "Can view" first, as drawn. */
const MENU_LEVELS: AccessLevel[] = ['view', 'review', 'manage']

const GENERAL_ACCESS_LABEL: Record<GeneralAccess, string> = {
  restricted: 'is Restricted',
  view: LEVEL_MENU_LABEL.view,
  review: LEVEL_MENU_LABEL.review,
  manage: LEVEL_MENU_LABEL.manage,
}

/** One row of "People with access". The creator always has access and is shown without a menu. */
type AccessRow =
  | { kind: 'creator'; id: 'creator'; person: JobManager }
  | { kind: 'member'; id: string; member: AccessMember }
  | { kind: 'invite'; id: string; invite: InvitedPerson }

interface PermissionsStepProps {
  backHref: string
  creator: JobManager | null
  members: AccessMember[]
  invited: InvitedPerson[]
  suggested: JobManager[]
  generalAccess: GeneralAccess
  /** False until there is a job to share; the actions then wait. */
  canEdit: boolean
  onGeneralAccessChange: (access: GeneralAccess) => void
  /** `person` is the suggested person clicked, or null for the email invite. */
  onInvite: (person: JobManager | null) => void
  onChangeLevel: (member: AccessMember, level: AccessLevel) => void
  onRevoke: (member: AccessMember) => void
  /** An invited person's level, from their menu. */
  onChangeInviteLevel: (invite: InvitedPerson, level: AccessLevel) => void
  /** Change email, Resend invite or Revoke invite, from an invited person's menu. */
  onInviteAction: (invite: InvitedPerson, action: InviteAction) => void
  onBack: () => void
  /** Save & continue: on to the Publish step. */
  onContinue: () => void
}

// Figma: section labels are Body/xS Regular in text/Tetiary, trimmed to cap
// height, so the 24px gap below them is measured from the letters.
const sectionLabel = 'text-body-xs leading-19_2 text-text-tertiary text-trim-cap'

function PermissionsStep({
  backHref,
  creator,
  members,
  invited,
  suggested,
  generalAccess,
  canEdit,
  onGeneralAccessChange,
  onInvite,
  onChangeLevel,
  onRevoke,
  onChangeInviteLevel,
  onInviteAction,
  onBack,
  onContinue,
}: PermissionsStepProps) {
  const [expanded, setExpanded] = useState(false)
  // The open menu: a row's id, or 'general' for the general access row.
  const [menu, setMenu] = useState<{ id: string; anchor: AnchorRect } | null>(null)

  const rows: AccessRow[] = [
    ...(creator ? [{ kind: 'creator' as const, id: 'creator' as const, person: creator }] : []),
    ...members.map((member) => ({
      kind: 'member' as const,
      id: `member:${member.userId}`,
      member,
    })),
    ...invited.map((invite) => ({
      kind: 'invite' as const,
      id: `invite:${invite.email}`,
      invite,
    })),
  ]
  const shown = visibleRows(rows, expanded)
  // The faces on "See more people" are the rows still hidden, up to two.
  const hiddenFaces = rows.slice(COLLAPSED_ROWS, COLLAPSED_ROWS + 2)

  function toggleMenu(id: string, event: MouseEvent<HTMLButtonElement>) {
    // Read the button's place now: React clears `currentTarget` once the
    // handler returns, and the updater below can run after that.
    const anchor = toAnchor(event.currentTarget.getBoundingClientRect())
    setMenu((current) => (current?.id === id ? null : { id, anchor }))
  }

  function closeMenu() {
    setMenu(null)
  }

  /** The level and action items for a member or invited row. Figma: 9270:378362. */
  function memberMenu(row: AccessRow & { kind: 'member' | 'invite' }): ReactNode {
    const state: MemberState = row.kind === 'member' ? 'active' : 'invited'
    const spec = MEMBER_MENUS[state]
    const currentLevel = row.kind === 'member' ? levelOfRole(row.member.role) : row.invite.level
    return (
      <>
        {spec.levels ? (
          <AccessMenuSection border={spec.groups.length > 0}>
            {MENU_LEVELS.map((level) => (
              <AccessMenuItem
                key={level}
                label={LEVEL_MENU_LABEL[level]}
                checked={currentLevel === level}
                onSelect={() => {
                  closeMenu()
                  if (currentLevel === level) return
                  if (row.kind === 'member') onChangeLevel(row.member, level)
                  else onChangeInviteLevel(row.invite, level)
                }}
              />
            ))}
          </AccessMenuSection>
        ) : null}
        {spec.groups.map((group, index) => (
          <AccessMenuSection
            key={index}
            title={group.heading}
            border={index < spec.groups.length - 1}
          >
            {group.actions.map((item) => (
              <AccessMenuItem
                key={item.action}
                label={item.label}
                danger={item.danger}
                onSelect={() => {
                  closeMenu()
                  if (row.kind === 'member') {
                    if (item.action === 'revoke-access') onRevoke(row.member)
                  } else if (item.action !== 'revoke-access') {
                    onInviteAction(row.invite, item.action)
                  }
                }}
              />
            ))}
          </AccessMenuSection>
        ))}
      </>
    )
  }

  function openMenuFor(): ReactNode {
    if (!menu) return null
    const anchor = menu.anchor
    if (menu.id === 'general') {
      return (
        <AccessMenu label="General access" anchor={anchor} onClose={closeMenu}>
          <AccessMenuSection>
            {(['restricted', ...MENU_LEVELS] as GeneralAccess[]).map((option) => (
              <AccessMenuItem
                key={option}
                label={GENERAL_ACCESS_LABEL[option]}
                checked={generalAccess === option}
                onSelect={() => {
                  closeMenu()
                  onGeneralAccessChange(option)
                }}
              />
            ))}
          </AccessMenuSection>
        </AccessMenu>
      )
    }
    const row = rows.find((item) => item.id === menu.id)
    if (!row || row.kind === 'creator') return null
    return (
      <AccessMenu
        label={row.kind === 'member' ? row.member.name : row.invite.email}
        anchor={anchor}
        onClose={closeMenu}
      >
        {memberMenu(row)}
      </AccessMenu>
    )
  }

  return (
    <div className="flex flex-col gap-40">
      <div className="flex h-[24px] items-center">
        <TextButton
          size="md"
          iconLeft={<DashboardIcon name="chevron-left-solid" size={11} />}
          href={backHref}
        >
          Back
        </TextButton>
      </div>

      <div className="flex flex-col gap-[16px]">
        <h1 className="-my-[9px] text-subtitle-l leading-[33.1px] font-semibold text-text-primary">
          Permissions
        </h1>
        <p className="-my-[5px] text-body-xs leading-19_2 font-medium text-text-secondary">
          Choose who can see and manage this job.
        </p>
      </div>

      <div className="flex h-[4px] shrink-0 items-center">
        <Divider />
      </div>

      {/* Suggested: company people without access, as Figma's UserChips (9270:376943),
          14px apart. The line under the name is their team, when the API sends it. */}
      {suggested.length > 0 ? (
        <section className="flex flex-col gap-24">
          <h2 className={sectionLabel}>Suggested</h2>
          <ul className="flex flex-wrap gap-x-[14px] gap-y-[12px]">
            {suggested.map((person) => (
              <li key={person.id ?? person.name} className="flex min-w-0">
                <UserChip
                  name={person.name}
                  subText={person.team}
                  avatar={<PersonAvatar person={person} size={24} circular />}
                  // Before there is a job to share, the chips are only shown.
                  onClick={canEdit ? () => onInvite(person) : undefined}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* With no one to suggest, the rule above already separates the sections. */}
      {suggested.length > 0 ? (
        <div className="flex h-[4px] shrink-0 items-center">
          <Divider />
        </div>
      ) : null}

      {/* Figma: the heading and its note 10px apart (both trimmed to cap height),
          then the button 24px below. */}
      <section className="flex flex-col gap-24">
        <div className="flex flex-col gap-[10px]">
          <h2 className="text-caption-s leading-16 font-semibold text-text-secondary text-trim-cap">
            INVITE COLLABORATORS
          </h2>
          <p className="text-body-xs leading-19_2 text-text-tertiary text-trim-cap">
            You can invite and add other team members or recruiter to collaborate on this job.
          </p>
        </div>
        <div className="flex">
          <Button
            variant="secondary"
            accent="blue"
            size="sm"
            disabled={!canEdit}
            onClick={() => onInvite(null)}
          >
            Send invite
          </Button>
        </div>
      </section>

      <div className="flex h-[4px] shrink-0 items-center">
        <Divider />
      </div>

      {/* Figma: the label, 24px, then the rows 8px apart. "Anyone" is a
          List Item/Permission too, its avatar the 20px globe in text/Tetiary. */}
      <section className="flex flex-col gap-24">
        <h2 className={sectionLabel}>People with access</h2>
        <div className="flex flex-col gap-[8px]">
          <ListItemPermission
            name="Anyone"
            email="Every team member"
            avatar={
              <AvatarIcon size="md">
                <DashboardIcon name="globe-alt-solid" size={20} />
              </AvatarIcon>
            }
            actionLabel={
              generalAccess === 'restricted' ? 'Restricted' : LEVEL_MENU_LABEL[generalAccess]
            }
            actionProps={{
              'aria-haspopup': 'menu',
              'aria-expanded': menu?.id === 'general',
              disabled: !canEdit,
            }}
            onAction={(event) => toggleMenu('general', event)}
          />

          {shown.map((row) => (
            <AccessRowView
              key={row.id}
              row={row}
              canEdit={canEdit}
              menuOpen={menu?.id === row.id}
              onToggle={(event) => toggleMenu(row.id, event)}
            />
          ))}

          {rows.length > COLLAPSED_ROWS ? (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((current) => !current)}
              className="flex h-[32px] items-center gap-[8px] text-body-s font-medium text-text-blue-accent"
            >
              <span className="flex items-center -space-x-[4px]">
                {expanded
                  ? null
                  : hiddenFaces.map((row) =>
                      row.kind === 'invite' ? (
                        <span
                          key={row.id}
                          className="inline-flex rounded-full bg-bg-secondary text-text-tertiary"
                        >
                          <DashboardIcon name="user-circle-solid" size={16} />
                        </span>
                      ) : (
                        <PersonAvatar
                          key={row.id}
                          size={16}
                          person={
                            row.kind === 'creator'
                              ? row.person
                              : { name: row.member.name, colour: colourFor(row.member.userId) }
                          }
                        />
                      ),
                    )}
              </span>
              <span>{expanded ? 'See less' : 'See more people'}</span>
              <DashboardIcon
                name={expanded ? 'chevron-up-solid' : 'chevron-down-solid'}
                size={12}
              />
            </button>
          ) : null}
        </div>
      </section>

      <div className="flex h-[4px] shrink-0 items-center">
        <Divider />
      </div>

      {/* Figma: the buttons sit in a frame with 10px above and below. */}
      <div className="flex items-center gap-[12px] py-[10px]">
        <Button
          variant="secondary"
          accent="blue"
          size="md"
          iconPrefix={<DashboardIcon name="arrow-left-solid" size={14} />}
          onClick={onBack}
        >
          Back
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          iconSuffix={<DashboardIcon name="check-circle-solid" size={14} />}
          onClick={onContinue}
        >
          Save &amp; continue
        </Button>
      </div>

      {openMenuFor()}
    </div>
  )
}

interface AccessRowViewProps {
  row: AccessRow
  canEdit: boolean
  menuOpen: boolean
  onToggle: (event: MouseEvent<HTMLButtonElement>) => void
}

/** One person on the job. Figma: "List Item/Permission" 9126:476057. */
function AccessRowView({ row, canEdit, menuOpen, onToggle }: AccessRowViewProps) {
  if (row.kind === 'invite') {
    return (
      <ListItemPermission
        email={row.invite.email}
        status="invited"
        actionLabel={memberButtonLabel('invited')}
        actionProps={{ 'aria-haspopup': 'menu', 'aria-expanded': menuOpen, disabled: !canEdit }}
        onAction={onToggle}
      />
    )
  }

  const name = row.kind === 'creator' ? row.person.name : row.member.name
  const email = row.kind === 'creator' ? (row.person.email ?? '') : row.member.email
  const avatar =
    row.kind === 'creator' ? row.person : { name, colour: colourFor(row.member.userId) }

  return (
    <ListItemPermission
      name={name}
      email={email}
      avatar={<PersonAvatar person={avatar} size={20} circular />}
      actionLabel={memberButtonLabel('active')}
      // The creator's level cannot be changed through the API, so their button is drawn without a menu.
      actionProps={
        row.kind === 'creator'
          ? { disabled: true }
          : { 'aria-haspopup': 'menu', 'aria-expanded': menuOpen, disabled: !canEdit }
      }
      onAction={row.kind === 'creator' ? undefined : onToggle}
    />
  )
}

export { PermissionsStep }
export type { GeneralAccess, InviteAction, InvitedPerson, PermissionsStepProps }
