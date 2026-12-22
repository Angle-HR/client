'use client'

import { useRef, useState } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { EmailTagsInput } from '@/components/jobs/create/email-tags-input'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { Button, ListItemRadioSelection, Modal, ModalActions, TextInput } from '@/components/ui'
import {
  ACCESS_LEVELS,
  LEVEL_CONFIRM,
  LEVEL_LABEL,
  addEmailTags,
  isValidEmail,
  sendableEmails,
} from '@/lib/jobs/permissions-step'

import type { AccessLevel, AccessMember, EmailTag } from '@/lib/jobs/permissions-step'
import type { JobManager } from '@/lib/jobs/types'

/**
 * The modals of the Permissions step: invite people to the job, and confirm a
 * change of access or a removal. Figma: "Invite Team members to this job"
 * 9270:377053, 9270:376989 (opened from a suggested person), the same modal on
 * the jobs page as "Invite a new team member" (10910:443955), and the confirm
 * pop-ups in the dev-note sheet 9270:378362. Copy is the designer's.
 */

// The same body text the other job modals use.
const bodyText = '-my-[5px] text-body-s leading-19_5 font-medium text-text-secondary'

// Level descriptions as the invite modal draws them.
const LEVEL_DESCRIPTION: Record<AccessLevel, string> = {
  manage:
    'Edit, publish and close the job, invite others, move and reject applicants, export, ideal for hiring managers.',
  review:
    'See applicants, leave notes & scores, move stages, ideal for interviewers and team leads.',
  view: 'See the job and hiring pipeline without making changes, for stakeholders.',
}

interface InviteModalProps {
  /** The jobs page calls it "Invite a new team member" (10910:446615). */
  title?: string
  /** Set when opened from a suggested person: they are invited and no email is typed. */
  person: JobManager | null
  sending: boolean
  onSend: (emails: string[], level: AccessLevel) => void
  onClose: () => void
}

function InviteModal({
  title = 'Invite Team members to this job',
  person,
  sending,
  onSend,
  onClose,
}: InviteModalProps) {
  const emailField = useRef<HTMLInputElement>(null)
  const [tags, setTags] = useState<EmailTag[]>([])
  const [draft, setDraft] = useState('')
  // A suggested person opens on Review, as drawn. An email starts with no level.
  const [level, setLevel] = useState<AccessLevel | null>(person ? 'review' : null)

  const invalid = tags.some((tag) => !tag.valid)
  // What is typed but not yet a tag still counts when sending.
  const emails = sendableEmails(addEmailTags(tags, draft))
  const canSend = !sending && level !== null && (person !== null || emails.length > 0)

  function send() {
    if (!canSend || level === null) return
    onSend(person ? [] : emails, level)
  }

  return (
    <Modal
      open
      title={title}
      icon={<DashboardIcon name="user-plus-solid" size={14} />}
      onClose={onClose}
      width={500}
      // Figma opens it with the email field focused.
      initialFocus={emailField}
    >
      <div className="flex flex-col gap-[28px]">
        {person ? (
          <div className="flex items-center gap-[8px]">
            <PersonAvatar person={person} size={24} />
            <span className="text-body-s font-medium text-text-primary">{person.name}</span>
          </div>
        ) : (
          <div className="flex flex-col gap-[6px]">
            {/* 9270:377053 labels the field above it. */}
            <span
              aria-hidden="true"
              className="flex h-[9px] items-center pl-[3px] text-body-xs leading-none font-medium-550 text-text-tertiary"
            >
              Email address
            </span>
            <EmailTagsInput
              inputRef={emailField}
              tags={tags}
              draft={draft}
              invalid={invalid}
              onTagsChange={setTags}
              onDraftChange={setDraft}
            />
            {invalid ? (
              <p className="pl-[3px] text-body-xs text-trim-cap text-text-error">
                Please provide a valid email address
              </p>
            ) : null}
          </div>
        )}

        {/* Figma 9270:376989: "Access level" (Body/S Medium, cap-trimmed) 14px
            over the options, each a List Item/Radio selection (Title position
            Top) 4px apart. The whole row selects it; the chosen one shows only
            its filled radio, as in Figma. */}
        <fieldset className="flex flex-col gap-[14px]">
          <legend className="float-left text-body-s font-medium text-trim-cap text-text-secondary">
            Access level
          </legend>
          <div className="flex flex-col gap-[4px]">
            {ACCESS_LEVELS.map((option) => (
              <ListItemRadioSelection
                key={option}
                layout="top"
                name="invite-access-level"
                value={LEVEL_LABEL[option]}
                label={LEVEL_DESCRIPTION[option]}
                selected={level === option}
                onSelect={() => setLevel(option)}
              />
            ))}
          </div>
        </fieldset>
      </div>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" accent="blue" size="md" disabled={!canSend} onClick={send}>
          Send Invite
        </Button>
      </ModalActions>
    </Modal>
  )
}

/** The person as the confirm copy names them: their name, or their email when they have none. */
function who(member: AccessMember): string {
  return member.name || member.email
}

interface ChangeAccessModalProps {
  /** A member's name or email, or the address an invite went to. */
  who: string
  level: AccessLevel
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}

function ChangeAccessModal({
  who: person,
  level,
  busy,
  onConfirm,
  onClose,
}: ChangeAccessModalProps) {
  const copy = LEVEL_CONFIRM[level]
  return (
    <Modal open title={copy.title} onClose={onClose}>
      <p className={bodyText}>{`${person} ${copy.body}`}</p>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" accent="blue" size="md" disabled={busy} onClick={onConfirm}>
          Change
        </Button>
      </ModalActions>
    </Modal>
  )
}

interface RevokeAccessModalProps {
  member: AccessMember
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}

function RevokeAccessModal({ member, busy, onConfirm, onClose }: RevokeAccessModalProps) {
  return (
    <Modal open title="Revoke access?" onClose={onClose}>
      <p className={bodyText}>
        {`${who(member)} will lose access to this job straight away. Their notes and scores will stay.`}
      </p>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" accent="red" size="md" disabled={busy} onClick={onConfirm}>
          Remove
        </Button>
      </ModalActions>
    </Modal>
  )
}

interface ChangeEmailModalProps {
  /** The address the invite went to; shown as the field's placeholder, as drawn. */
  email: string
  busy: boolean
  onSave: (email: string) => void
  onClose: () => void
}

/** Figma: "Change email" in 9270:378362. Save stays off until a new, valid address is typed. */
function ChangeEmailModal({ email, busy, onSave, onClose }: ChangeEmailModalProps) {
  const [next, setNext] = useState('')
  const typed = next.trim()
  const invalid = typed !== '' && !isValidEmail(typed)
  return (
    <Modal open title="Change email" onClose={onClose}>
      <p className={bodyText}>
        We&apos;ll send a confirmation to the new address, once it&apos;s confirmed the email will
        change
      </p>
      <TextInput
        label="New email address"
        type="email"
        placeholder={email}
        value={next}
        onChange={(event) => setNext(event.target.value)}
        errorText={invalid ? 'Enter a valid email address' : undefined}
      />
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          disabled={busy || typed === '' || invalid || typed === email}
          onClick={() => onSave(typed)}
        >
          Save
        </Button>
      </ModalActions>
    </Modal>
  )
}

interface RevokeInviteModalProps {
  /** The invited person's name or email. */
  who: string
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}

/** Figma: "Revoke invite?" in 9270:378362. */
function RevokeInviteModal({ who: person, busy, onConfirm, onClose }: RevokeInviteModalProps) {
  return (
    <Modal open title="Revoke invite?" onClose={onClose}>
      <p className={bodyText}>{`${person} won't be able to join with this invite.`}</p>
      <ModalActions>
        <Button variant="primary" accent="default" size="md" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" accent="red" size="md" disabled={busy} onClick={onConfirm}>
          Remove
        </Button>
      </ModalActions>
    </Modal>
  )
}

export {
  ChangeAccessModal,
  ChangeEmailModal,
  InviteModal,
  RevokeAccessModal,
  RevokeInviteModal,
  who,
}
