'use client'

import { useRef, useState, type ReactElement } from 'react'

import { matching } from '@/components/applications/address-field'
import { QuestionDialog, Sentence } from '@/components/contracts/question-dialog'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, toAnchor, underOrOver, type AnchorRect } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  Button,
  HelperText,
  LabelWrapper,
  ListItemDefault,
  Modal,
  ModalActions,
  TextButton,
  TextInput,
} from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { isValidEmail } from '@/lib/jobs/permissions-step'

import type { ContractSigner } from '@/lib/contracts/contract'
import type { JobManager } from '@/lib/jobs/types'

/** What can be asked about signatures (Figma: Manage signatures, 11311:255681). */
type SignatureQuestion =
  | { kind: 'request' }
  | { kind: 'add' }
  | { kind: 'remind'; signer: ContractSigner }
  | { kind: 'remind-all' }
  | { kind: 'edit'; signer: ContractSigner }
  | { kind: 'remove'; signer: ContractSigner }
  | { kind: 'cancel' }

/** What was answered. */
type SignatureAnswer =
  | { kind: 'request'; people: string[] }
  | { kind: 'remind'; signerId?: string }
  | { kind: 'edit'; signerId: string; email: string }
  | { kind: 'remove'; signerId?: string }

interface SignatureDialogProps {
  question: SignatureQuestion
  /** The candidate's first name. */
  candidate: string
  people: ReadonlyArray<JobManager>
  pending: boolean
  error?: string
  onAnswer: (answer: SignatureAnswer) => void
  onClose: () => void
}

function SignatureDialog({
  question,
  candidate,
  people,
  pending,
  error,
  onAnswer,
  onClose,
}: SignatureDialogProps): ReactElement {
  const shared = { pending, error, onClose }
  switch (question.kind) {
    case 'request':
    case 'add':
      return (
        <RequestDialog
          {...shared}
          title={question.kind === 'add' ? 'Add a new signer' : 'Request signatures'}
          candidate={candidate}
          people={people}
          onSend={(names) => onAnswer({ kind: 'request', people: names })}
        />
      )
    case 'remind':
      return (
        <QuestionDialog
          {...shared}
          title="Send reminder"
          icon="bell-alert-solid"
          confirm="Send"
          onConfirm={() => onAnswer({ kind: 'remind', signerId: question.signer.id })}
        >
          {`Send a reminder email to ${firstWord(question.signer.name)}.`}
        </QuestionDialog>
      )
    case 'remind-all':
      return (
        <QuestionDialog
          {...shared}
          title="Send reminder"
          icon="bell-alert-solid"
          confirm="Send"
          onConfirm={() => onAnswer({ kind: 'remind' })}
        >
          Send a reminder email to all team members with outstanding signatures.
        </QuestionDialog>
      )
    case 'edit':
      return (
        <EditDialog
          {...shared}
          signer={question.signer}
          onSend={(email) => onAnswer({ kind: 'edit', signerId: question.signer.id, email })}
        />
      )
    case 'remove':
      return (
        <QuestionDialog
          {...shared}
          title="Remove Signee"
          icon="trash-solid"
          confirm="Remove"
          danger
          onConfirm={() => onAnswer({ kind: 'remove', signerId: question.signer.id })}
        >
          Remove signee and revoke their signature invitation.
        </QuestionDialog>
      )
    case 'cancel':
      return (
        <QuestionDialog
          {...shared}
          title="Cancel signature request"
          icon="x-circle-solid"
          confirm="Cancel request"
          danger
          onConfirm={() => onAnswer({ kind: 'remove' })}
        >
          Cancel all signature requests and revoke all outstanding signature invitations.
        </QuestionDialog>
      )
  }
}

/** A name for a sentence; an address stays whole. */
const firstWord = (name: string): string => name.trim().split(/\s+/)[0] ?? name

interface Shared {
  pending: boolean
  error?: string
  onClose: () => void
}

function EditDialog({
  signer,
  onSend,
  ...shared
}: Shared & { signer: ContractSigner; onSend: (email: string) => void }): ReactElement {
  const [email, setEmail] = useState(signer.email)
  const [tried, setTried] = useState(false)
  const valid = isValidEmail(email.trim())
  return (
    <QuestionDialog
      {...shared}
      title="Edit Signee"
      icon="pencil-edit-solid"
      confirm="Resend invite"
      onConfirm={() => {
        setTried(true)
        if (valid) onSend(email.trim())
      }}
    >
      <Sentence>
        Edit the signee’s email address, then send or resend the signature invitation.
      </Sentence>
      <TextInput
        label="Email address"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        errorText={tried && !valid ? 'Enter a valid email address' : undefined}
      />
    </QuestionDialog>
  )
}

/** A name on the team, or an email address, or null. */
function personFor(text: string, people: ReadonlyArray<JobManager>): string | null {
  const wanted = text.trim().toLowerCase()
  const match = people.find((person) =>
    [person.name.toLowerCase(), person.email?.toLowerCase()].includes(wanted),
  )
  if (match) return match.email ?? match.name
  return isValidEmail(wanted) ? wanted : null
}

/** Request signatures (11311:256798) and Add a new signer: names or addresses, each a chip. */
function RequestDialog({
  title,
  candidate,
  people,
  pending,
  error,
  onSend,
  onClose,
}: Shared & {
  title: string
  candidate: string
  people: ReadonlyArray<JobManager>
  onSend: (people: string[]) => void
}): ReactElement {
  const [picked, setPicked] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [problem, setProblem] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [at, setAt] = useState<AnchorRect | null>(null)
  const [active, setActive] = useState(0)
  const shown = at
    ? matching(
        people.filter(({ name, email }) => !picked.includes(email ?? name)),
        draft,
      )
    : []
  const current = shown[Math.min(active, shown.length - 1)]

  function pick(person: JobManager): void {
    setPicked((all) => [...new Set([...all, person.email ?? person.name])])
    setDraft('')
    setProblem('')
    setAt(null)
  }

  /** Turns what was typed into chips; what isn't a teammate or an address stays to be fixed. */
  function take(): string[] | null {
    setAt(null)
    const added: string[] = []
    const wrong: string[] = []
    for (const text of draft.split(',').filter((item) => item.trim())) {
      const person = personFor(text, people)
      if (person) added.push(person)
      else wrong.push(text.trim())
    }
    const all = [...new Set([...picked, ...added])]
    setPicked(all)
    setDraft(wrong.join(', '))
    // Not in Figma.
    setProblem(wrong.length ? 'Enter a teammate’s name or a valid email address' : '')
    return wrong.length ? null : all
  }

  const nameOf = (email: string): string =>
    people.find((person) => person.email === email)?.name ?? email

  return (
    <Modal
      open
      width={500}
      gap={28}
      title={title}
      icon={<DashboardIcon name="signature-solid" size={14} />}
      onClose={onClose}
    >
      <Sentence>
        Ask the people who need to sign {candidate}’s contract before it’s sent to{' '}
        {/* Figma says "her". */}
        them.
      </Sentence>
      <div className="flex flex-col gap-[8px]">
        <LabelWrapper label="Email address" htmlFor="contract-signers" />
        <div
          ref={box}
          // The empty room under the line is the field too.
          onMouseDown={(event) => {
            if (event.target !== event.currentTarget) return
            event.preventDefault()
            field.current?.focus()
          }}
          className={`flex min-h-[80px] cursor-text flex-wrap content-start items-center gap-[4px] rounded-sm-8 border p-[7px] ${problem ? 'border-border-input-error bg-bg-input-focus' : 'border-border-input-placeholder bg-bg-input-placeholder focus-within:border-border-input-focus focus-within:bg-bg-input-focus'}`}
        >
          {picked.map((email) => (
            <span
              key={email}
              className="flex h-[20px] items-center gap-[4px] rounded-xs-4 bg-bg-transparent-light pr-[2px] pl-[6px] text-body-xs font-medium text-text-primary"
            >
              {nameOf(email)}
              <button
                type="button"
                aria-label={`Remove ${nameOf(email)}`}
                className="inline-flex size-[16px] cursor-pointer items-center justify-center rounded-xs-4 text-text-tertiary hover:bg-bg-transparent-medium"
                onClick={() => setPicked((all) => all.filter((item) => item !== email))}
              >
                <DashboardIcon name="x-mark-solid" size={10} />
              </button>
            </span>
          ))}
          <input
            id="contract-signers"
            autoFocus
            value={draft}
            ref={field}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={current !== undefined}
            aria-controls={current ? 'contract-team' : undefined}
            aria-activedescendant={current ? `contract-team-${current.id}` : undefined}
            aria-invalid={Boolean(problem)}
            aria-describedby="contract-signers-help"
            placeholder={picked.length ? '' : 'Add names or emails, separated by commas'}
            onChange={(event) => {
              setDraft(event.target.value)
              setProblem('')
              setActive(0)
              setAt(box.current && toAnchor(box.current.getBoundingClientRect()))
            }}
            onBlur={() => {
              if (draft.trim()) take()
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (current && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
                event.preventDefault()
                const step = event.key === 'ArrowDown' ? 1 : -1
                setActive((shown.indexOf(current) + step + shown.length) % shown.length)
              } else if (current && (event.key === 'Enter' || event.key === 'Tab')) {
                event.preventDefault()
                pick(current)
              } else if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault()
                take()
              } else if (event.key === 'Backspace' && !draft) {
                setPicked((all) => all.slice(0, -1))
              }
            }}
            className="h-[20px] min-w-[120px] flex-1 bg-transparent text-body-s font-medium text-text-primary outline-none placeholder:text-text-input-placeholder"
          />
          {/* Not drawn in this dialog; the same list as an email's Cc (13162:128091). */}
          {at && current ? (
            <Floating
              anchor={at}
              place={(size) => underOrOver(at, size)}
              focusFirstItem={false}
              inside={[box]}
              onClose={() => setAt(null)}
              returnFocus={() => field.current}
            >
              <FloatingInput
                width={at.right - at.left}
                listProps={{ id: 'contract-team', 'aria-label': 'Select a person' }}
                // The caret stays in the field while a name is clicked.
                onMouseDown={(event) => event.preventDefault()}
              >
                <FloatingInputSection title="Select a person">
                  {shown.map((person) => (
                    <ListItemDefault
                      key={person.id ?? person.name}
                      id={`contract-team-${person.id}`}
                      state={person === current ? 'hover' : undefined}
                      selected={person === current}
                      mainText={person.name}
                      subText={person.email}
                      subTextAlignment="left"
                      icon={<PersonAvatar person={person} size={16} />}
                      onClick={() => pick(person)}
                    />
                  ))}
                </FloatingInputSection>
              </FloatingInput>
            </Floating>
          ) : null}
        </div>
        <HelperText id="contract-signers-help" state={problem ? 'error' : 'neutral'}>
          {problem || 'Each person gets an email with a link to sign.'}
        </HelperText>
      </div>
      {/* No help page yet. */}
      <TextButton
        size="md"
        disabled
        className="w-fit"
        iconRight={<DashboardIcon name="arrow-top-right-on-square-outline" size={10} />}
        iconRightSize={10}
      >
        How signature requests work
      </TextButton>
      {error ? (
        <p role="alert" className="text-body-s text-text-error">
          {error}
        </p>
      ) : null}
      <ModalActions>
        <Button variant="primary" size="md" disabled={pending} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          accent="blue"
          size="md"
          loading={pending}
          disabled={picked.length === 0 && !draft.trim()}
          onClick={() => {
            const all = take()
            if (all?.length) onSend(all)
          }}
        >
          Send request
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { SignatureDialog, firstWord }
export type { SignatureAnswer, SignatureQuestion }
