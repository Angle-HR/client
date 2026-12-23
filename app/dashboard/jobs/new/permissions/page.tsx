'use client'

import { useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useMemo, useState } from 'react'

import { JobFlowHeader } from '@/components/jobs/create/job-flow-header'
import {
  ChangeAccessModal,
  ChangeEmailModal,
  InviteModal,
  RevokeAccessModal,
  RevokeInviteModal,
  who,
} from '@/components/jobs/create/permission-modals'
import { PermissionsStep } from '@/components/jobs/create/permissions-step'
import { CENTRED_STEP } from '@/components/jobs/create/step-layout'
import { JobToast } from '@/components/jobs/job-toast'
import { apiMessage } from '@/lib/jobs/api'
import {
  LEVEL_ROLE,
  splitInvites,
  suggestedPeople,
  toAccessMembers,
  withMember,
  withoutMember,
} from '@/lib/jobs/permissions-step'
import { useJob, useJobMembers, usePeople } from '@/lib/queries'
import { queryKeys } from '@/lib/query-keys'
import { requests } from '@/lib/requests'
import { idFromAddress, toShortId } from '@/lib/short-id'

import type {
  GeneralAccess,
  InviteAction,
  InvitedPerson,
} from '@/components/jobs/create/permissions-step'
import type { JobToastState } from '@/components/jobs/job-toast'
import type { ApiJobMember } from '@/lib/jobs/api-types'
import type { AccessLevel, AccessMember } from '@/lib/jobs/permissions-step'
import type { JobManager } from '@/lib/jobs/types'

/**
 * The "Permissions" step of job creation. Figma: "Job Creation/Permissions"
 * 9270:393565, the default page 9270:376943 and its modals.
 *
 * `?job=<id>` is the job being set up. Every change applies straight away: the
 * whole hiring team is read, changed, and saved back, as the API replaces it.
 */

const NO_PEOPLE: JobManager[] = []
const NO_MEMBERS: ApiJobMember[] = []

/** The open modal, with what it acts on. */
type PermissionModal =
  | { kind: 'invite'; person: JobManager | null }
  | { kind: 'level'; member: AccessMember; level: AccessLevel }
  | { kind: 'revoke'; member: AccessMember }
  | { kind: 'invite-level'; invite: InvitedPerson; level: AccessLevel }
  | { kind: 'change-email'; invite: InvitedPerson }
  | { kind: 'revoke-invite'; invite: InvitedPerson }

/** Company people carry an id; the team is keyed on it. */
function memberFromPerson(person: JobManager): Pick<AccessMember, 'userId' | 'name' | 'email'> {
  return { userId: person.id ?? '', name: person.name, email: person.email ?? '' }
}

function PermissionsPage() {
  const router = useRouter()
  const params = useSearchParams()
  const queryClient = useQueryClient()
  const jobId = idFromAddress(params.get('job'))
  const backHref = jobId
    ? `/dashboard/jobs/new/application?job=${toShortId(jobId)}`
    : '/dashboard/jobs/new/application'
  const publishHref = jobId
    ? `/dashboard/jobs/new/publish?job=${toShortId(jobId)}`
    : '/dashboard/jobs/new/publish'

  const job = useJob(jobId).data
  const people = usePeople().data ?? NO_PEOPLE
  const teamRows = useJobMembers(jobId).data ?? NO_MEMBERS
  const creatorId = job?.created_by

  const creator = creatorId ? (people.find((person) => person.id === creatorId) ?? null) : null
  const members = useMemo(() => toAccessMembers(teamRows, creatorId), [teamRows, creatorId])
  const suggested = useMemo(() => {
    const withAccess = new Set(
      [creatorId, ...members.map((member) => member.userId)].filter((id): id is string =>
        Boolean(id),
      ),
    )
    return suggestedPeople(people, withAccess)
  }, [people, members, creatorId])

  // Emails sent this session: company invites, not attached to the job.
  const [invited, setInvited] = useState<InvitedPerson[]>([])
  const [generalAccess, setGeneralAccess] = useState<GeneralAccess>('restricted')
  const [modal, setModal] = useState<PermissionModal | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<JobToastState | null>(null)

  function fail(error: unknown) {
    setToast({ id: Date.now(), kind: 'error', message: apiMessage(error) })
  }

  /**
   * Reads the team and the job's revision, applies `change`, and saves the whole
   * team back. The read is fresh so a change made elsewhere is not overwritten.
   */
  async function writeTeam(change: (current: AccessMember[]) => AccessMember[]): Promise<void> {
    if (!jobId) return
    const [rows, fresh] = await Promise.all([requests.getJobMembers(jobId), requests.getJob(jobId)])
    const next = change(toAccessMembers(rows, fresh.created_by))
    await requests.setJobMembers(jobId, next, fresh.revision)
    await queryClient.invalidateQueries({ queryKey: queryKeys.jobMembers(jobId) })
    await queryClient.invalidateQueries({ queryKey: queryKeys.job(jobId) })
    await queryClient.invalidateQueries({ queryKey: queryKeys.jobs })
  }

  async function sendInvite(typed: string[], level: AccessLevel) {
    if (!jobId || busy) return
    // A suggested person is added directly; typed emails are sorted into people and invites.
    const person = modal?.kind === 'invite' ? modal.person : null
    const split = person
      ? { people: [person], emails: [] as string[] }
      : splitInvites(typed, people, creatorId)
    setBusy(true)
    try {
      if (split.people.length > 0) {
        await writeTeam((current) =>
          split.people.reduce(
            (team, added) => withMember(team, memberFromPerson(added), LEVEL_ROLE[level]),
            current,
          ),
        )
      }
      // Not company people: a company invite each. The API cannot attach it to this job.
      await Promise.all(split.emails.map((email) => requests.inviteTeammate({ email })))
      const added = split.emails
        .filter((email) => !invited.some((known) => known.email === email))
        .map((email) => ({ email, level }))
      setInvited((current) => [...current, ...added])
      setModal(null)
      setToast({ id: Date.now(), kind: 'done', message: 'Invite sent' })
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  async function changeLevel(member: AccessMember, level: AccessLevel) {
    if (busy) return
    setBusy(true)
    try {
      await writeTeam((current) => withMember(current, member, LEVEL_ROLE[level]))
      setModal(null)
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  async function revoke(member: AccessMember) {
    if (busy) return
    setBusy(true)
    try {
      await writeTeam((current) => withoutMember(current, member.userId))
      setModal(null)
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  /*
   * Invited people are company invites sent from this page: the API can't
   * attach them to the job, change an invite's address or withdraw one. So a
   * level change and Revoke invite only change this list, and Change email and
   * Resend invite send a company invite to the address. Figma: 9270:378362.
   */
  function changeInviteLevel(invite: InvitedPerson, level: AccessLevel) {
    setInvited((current) =>
      current.map((known) => (known.email === invite.email ? { ...known, level } : known)),
    )
    setModal(null)
  }

  function revokeInvite(invite: InvitedPerson) {
    setInvited((current) => current.filter((known) => known.email !== invite.email))
    setModal(null)
  }

  /** Sends a company invite to `email`, then shows Figma's toast. */
  async function sendCompanyInvite(email: string, done: Omit<JobToastState, 'id' | 'kind'>) {
    if (busy) return
    setBusy(true)
    try {
      await requests.inviteTeammate({ email })
      setModal(null)
      setToast({ id: Date.now(), kind: 'done', ...done })
    } catch (error) {
      fail(error)
    } finally {
      setBusy(false)
    }
  }

  function onInviteAction(invite: InvitedPerson, action: InviteAction) {
    if (action === 'change-email') setModal({ kind: 'change-email', invite })
    else if (action === 'revoke-invite') setModal({ kind: 'revoke-invite', invite })
    else void sendCompanyInvite(invite.email, { message: 'Invite resent' })
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Save as draft leaves the flow for the job list, as Save & continue does. */}
      <JobFlowHeader
        current="Permissions"
        mode="create"
        jobId={jobId}
        onSave={() => router.push('/dashboard/jobs?saved=draft')}
      />

      {/* `relative` makes this scroll area the box absolutely placed things
          inside it are measured from, so nothing in the step can poke out
          below it and make the dashboard card scroll as well. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        {/* A 560px column inside 40px padding, as 9270:376943 lays it out. It
            starts at the same edge as the first two steps, though nothing sits
            beside it, so the page doesn't shift from one step to the next. */}
        <div className={`w-[40rem] max-w-full p-40 ${CENTRED_STEP}`}>
          <PermissionsStep
            backHref={backHref}
            creator={creator}
            members={members}
            invited={invited}
            suggested={suggested}
            generalAccess={generalAccess}
            canEdit={Boolean(jobId)}
            onGeneralAccessChange={setGeneralAccess}
            onInvite={(person) => setModal({ kind: 'invite', person })}
            onChangeLevel={(member, level) => setModal({ kind: 'level', member, level })}
            onRevoke={(member) => setModal({ kind: 'revoke', member })}
            onChangeInviteLevel={(invite, level) =>
              setModal({ kind: 'invite-level', invite, level })
            }
            onInviteAction={onInviteAction}
            onBack={() => router.push(backHref)}
            onContinue={() => router.push(publishHref)}
          />
        </div>
      </div>

      {modal?.kind === 'invite' ? (
        <InviteModal
          person={modal.person}
          sending={busy}
          onSend={(typed, level) => void sendInvite(typed, level)}
          onClose={() => setModal(null)}
        />
      ) : null}
      {modal?.kind === 'level' ? (
        <ChangeAccessModal
          who={who(modal.member)}
          level={modal.level}
          busy={busy}
          onConfirm={() => void changeLevel(modal.member, modal.level)}
          onClose={() => setModal(null)}
        />
      ) : null}
      {modal?.kind === 'revoke' ? (
        <RevokeAccessModal
          member={modal.member}
          busy={busy}
          onConfirm={() => void revoke(modal.member)}
          onClose={() => setModal(null)}
        />
      ) : null}

      {modal?.kind === 'invite-level' ? (
        <ChangeAccessModal
          who={modal.invite.email}
          level={modal.level}
          busy={busy}
          onConfirm={() => changeInviteLevel(modal.invite, modal.level)}
          onClose={() => setModal(null)}
        />
      ) : null}
      {modal?.kind === 'change-email' ? (
        <ChangeEmailModal
          email={modal.invite.email}
          busy={busy}
          onSave={(email) =>
            void sendCompanyInvite(email, {
              message: 'Verification mail sent',
              detail: 'The email will be changed once verified.',
            })
          }
          onClose={() => setModal(null)}
        />
      ) : null}
      {modal?.kind === 'revoke-invite' ? (
        <RevokeInviteModal
          who={modal.invite.email}
          busy={busy}
          onConfirm={() => revokeInvite(modal.invite)}
          onClose={() => setModal(null)}
        />
      ) : null}

      <JobToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}

/** `useSearchParams` needs a Suspense boundary to keep the route statically renderable. */
function PermissionsRoute() {
  return (
    <Suspense fallback={null}>
      <PermissionsPage />
    </Suspense>
  )
}

export default PermissionsRoute
