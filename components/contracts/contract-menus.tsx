'use client'

import { useState, type ReactElement, type ReactNode, type RefObject } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, underOrOver, type AnchorRect } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import {
  Avatar,
  IconButton,
  ListItemButton,
  ListItemDefault,
  ListItemToggle,
  ListItemWithIcon,
} from '@/components/ui'
import {
  FloatingHeader,
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
  FloatingSubHeader,
} from '@/components/ui/floating-input'
import { signedCount } from '@/lib/contracts/contract-banner'
import { recentTemplates, searchTemplates, sortTemplates } from '@/lib/contracts/templates'

import type { SignatureQuestion } from '@/components/contracts/signature-dialogs'
import type { Contract } from '@/lib/contracts/contract'
import type { ContractTemplate } from '@/lib/contracts/templates'
import type { JobManager } from '@/lib/jobs/types'

const WIDTH = 230

/** A menu under the button that opened it, its right edge on the button's. */
function MenuUnder({
  anchor,
  button,
  onClose,
  children,
}: {
  anchor: AnchorRect
  button: RefObject<HTMLElement | null>
  onClose: () => void
  children: ReactNode
}): ReactNode {
  return (
    <Floating
      anchor={anchor}
      place={(size) => underOrOver(anchor, size, { left: anchor.right - size.width })}
      inside={[button]}
      returnFocus={() => button.current}
      onClose={onClose}
    >
      {children}
    </Floating>
  )
}

/** Who can work on the contract (Figma 11311:256133): teammates to tick, and a way to invite others. */
function CollaboratorsMenu({
  people,
  ids,
  onToggle,
  onInviteNew,
  onBack,
}: {
  people: ReadonlyArray<JobManager>
  ids: ReadonlyArray<string>
  onToggle: (person: JobManager) => void
  onInviteNew: () => void
  /** Set inside the More actions menu. */
  onBack?: () => void
}): ReactElement {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const shown = people.filter((person) => person.id && person.name.toLowerCase().includes(term))
  return (
    <FloatingInput
      width={WIDTH}
      maxHeight={304}
      header={
        onBack ? (
          <FloatingHeader
            size="small"
            navigation="back"
            title="Invite collaborators"
            onNavigate={onBack}
          />
        ) : undefined
      }
      search={
        <FloatingInputSearch
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search teammates"
          aria-label="Search teammates"
        />
      }
      listProps={{ 'aria-label': 'Teammates', 'aria-multiselectable': true }}
    >
      <FloatingInputSection border>
        {shown.map((person) => {
          const selected = ids.includes(person.id ?? '')
          return (
            <ListItemDefault
              key={person.id}
              leadingVisual={<PersonAvatar person={person} size={14} />}
              mainText={person.name}
              selected={selected}
              trailingVisual={selected ? <DashboardIcon name="check-solid" size={12} /> : undefined}
              onClick={() => onToggle(person)}
            />
          )
        })}
        {shown.length === 0 ? (
          <ListItemDefault withIcon={false} mainText="No matches" disabled />
        ) : null}
      </FloatingInputSection>
      <FloatingInputSection>
        <ListItemDefault
          icon={<DashboardIcon name="user-plus-solid" size={14} />}
          mainText="Invite new team members"
          onClick={onInviteNew}
        />
      </FloatingInputSection>
    </FloatingInput>
  )
}

/** Change template: a few used lately, or what the search finds, and the way to them all. */
function TemplatesMenu({
  templates,
  currentId,
  onPick,
  onSeeAll,
  onBack,
}: {
  templates: ReadonlyArray<ContractTemplate>
  currentId: string
  onPick: (template: ContractTemplate) => void
  onSeeAll: () => void
  onBack: () => void
}): ReactElement {
  const [query, setQuery] = useState('')
  const recent = recentTemplates(templates)
  const shown = query.trim()
    ? searchTemplates(templates, query)
    : recent.length
      ? recent
      : sortTemplates(templates, 'name').slice(0, 3)
  return (
    <FloatingInput
      width={WIDTH}
      header={
        <FloatingHeader
          size="small"
          navigation="back"
          title="Change template"
          onNavigate={onBack}
        />
      }
      search={
        <FloatingInputSearch
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search templates"
          aria-label="Search templates"
        />
      }
      listProps={{ 'aria-label': 'Templates' }}
    >
      <FloatingInputSection title={query.trim() ? undefined : 'Recently used'} border>
        {shown.map((template) => (
          <ListItemDefault
            key={template.id}
            icon={<DashboardIcon name="document-outline" size={14} />}
            mainText={template.name}
            selected={template.id === currentId}
            onClick={() => onPick(template)}
          />
        ))}
        {shown.length === 0 ? (
          <ListItemDefault withIcon={false} mainText="No matches" disabled />
        ) : null}
      </FloatingInputSection>
      <FloatingInputSection>
        <ListItemDefault
          icon={<DashboardIcon name="squares-2x2-outline" size={14} />}
          mainText="See all templates"
          onClick={onSeeAll}
        />
      </FloatingInputSection>
    </FloatingInput>
  )
}

interface MoreMenuProps {
  /** Still a draft: it can be thrown away. Once sent it is withdrawn instead. */
  draft: boolean
  /** Changed since it was sent: those changes can be thrown away. */
  edited: boolean
  canEdit: boolean
  canWithdraw: boolean
  highlighted: boolean
  people: ReadonlyArray<JobManager>
  collaboratorIds: ReadonlyArray<string>
  templates: ReadonlyArray<ContractTemplate>
  templateId: string
  /** From a template, so its words can become one. */
  canSaveTemplate: boolean
  onToggleCollaborator: (person: JobManager) => void
  onInviteNew: () => void
  onPickTemplate: (template: ContractTemplate) => void
  onAllTemplates: () => void
  onSaveTemplate: () => void
  onHighlight: (on: boolean) => void
  onDownload: () => void
  onDiscard: () => void
  onWithdraw: () => void
  onClose: () => void
}

/** The ⋯ menu (Figma: Handling the ellipsis, 11311:255464, and 11311:255826 once sent). */
function MoreMenu(props: MoreMenuProps): ReactElement {
  const [list, setList] = useState<'actions' | 'people' | 'templates'>('actions')
  const { onClose } = props
  const run = (action: () => void) => () => {
    onClose()
    action()
  }
  if (list === 'people') {
    return (
      <CollaboratorsMenu
        people={props.people}
        ids={props.collaboratorIds}
        onToggle={props.onToggleCollaborator}
        onInviteNew={run(props.onInviteNew)}
        onBack={() => setList('actions')}
      />
    )
  }
  if (list === 'templates') {
    return (
      <TemplatesMenu
        templates={props.templates}
        currentId={props.templateId}
        onPick={(template) => run(() => props.onPickTemplate(template))()}
        onSeeAll={run(props.onAllTemplates)}
        onBack={() => setList('actions')}
      />
    )
  }
  const more = <DashboardIcon name="chevron-right-outline" size={14} />
  return (
    <FloatingInput width={190} listProps={{ 'aria-label': 'More actions' }}>
      <FloatingInputSection border>
        <ListItemWithIcon
          icon={<DashboardIcon name="user-plus-outline" size={14} />}
          mainText="Invite collaborators"
          trailingIcon={more}
          onClick={() => setList('people')}
        />
        <ListItemWithIcon
          icon={<DashboardIcon name="squares-2x2-outline" size={14} />}
          mainText="Change template"
          trailingIcon={more}
          disabled={!props.canEdit}
          onClick={() => setList('templates')}
        />
        <ListItemDefault
          icon={<DashboardIcon name="document-plus-outline" size={14} />}
          mainText="Save as template"
          disabled={!props.canSaveTemplate}
          onClick={run(props.onSaveTemplate)}
        />
      </FloatingInputSection>
      <FloatingInputSection border>
        <ListItemToggle
          icon={<DashboardIcon name="cube-transparent-outline" size={14} />}
          mainText="Highlight Fields"
          checked={props.highlighted}
          onChange={props.onHighlight}
        />
        <ListItemDefault
          icon={<DashboardIcon name="arrow-down-tray-outline" size={14} />}
          mainText="Download as PDF"
          onClick={run(props.onDownload)}
        />
      </FloatingInputSection>
      <FloatingInputSection>
        {props.draft ? null : (
          <ListItemDefault
            icon={<DashboardIcon name="minus-circle-outline" size={14} />}
            mainText="Withdraw contract"
            danger
            disabled={!props.canWithdraw}
            onClick={run(props.onWithdraw)}
          />
        )}
        {props.draft || props.edited ? (
          <ListItemDefault
            icon={<DashboardIcon name="trash-outline" size={14} />}
            mainText="Discard draft"
            danger
            onClick={run(props.onDiscard)}
          />
        ) : null}
      </FloatingInputSection>
    </FloatingInput>
  )
}

/** Manage signatures (Figma 11311:257007): who signs for the company, and what can be done about each. */
function SignaturesMenu({
  contract,
  sendable,
  onAsk,
  onSendWithout,
}: {
  contract: Contract
  /** It hasn't been sent, so it still can be without them. */
  sendable: boolean
  onAsk: (question: SignatureQuestion) => void
  onSendWithout: () => void
}): ReactElement {
  const { signers } = contract
  const signed = signedCount(contract)
  return (
    <FloatingInput
      width={253}
      subHeader={
        <FloatingSubHeader>
          Signatures · {signed} of {signers.length}
        </FloatingSubHeader>
      }
      listProps={{ role: 'group', 'aria-label': 'Signatures' }}
    >
      <FloatingInputSection border>
        {signers.map((signer) => {
          const waiting = signer.status === 'waiting'
          const act = (label: string, icon: string, kind: 'remind' | 'edit' | 'remove') => (
            <IconButton
              variant="light-w-hover"
              size="sm"
              aria-label={`${label} ${signer.name}`}
              tooltip={label}
              icon={<DashboardIcon name={icon} size={14} />}
              onClick={() => onAsk({ kind, signer })}
            />
          )
          return (
            <ListItemButton
              key={signer.id}
              as="static"
              size={32}
              icon={
                <Avatar
                  size={14}
                  type="icon"
                  colour={waiting ? 'grey' : 'green'}
                  icon={<DashboardIcon name="signature-solid" size={10} />}
                  aria-hidden="true"
                />
              }
              // Their first name, as Figma has it: there's no room for more.
              mainText={signer.name.trim().split(/\s+/)[0] || signer.email}
              subText={waiting ? 'Waiting' : 'Signed'}
              subTextAlignment="left"
              alwaysShowButton
              button="three"
              trailingButton={waiting ? act('Remind', 'bell-alert-solid', 'remind') : undefined}
              trailingButton2={waiting ? act('Edit', 'pencil-edit-solid', 'edit') : undefined}
              trailingButton3={waiting ? act('Remove', 'trash-solid', 'remove') : undefined}
            />
          )
        })}
        {/* Figma has it only while nobody has signed. */}
        {signed === 0 && signers.length > 0 ? (
          <ListItemDefault
            as="button"
            icon={<DashboardIcon name="bell-alert-outline" size={14} />}
            mainText="Remind all"
            onClick={() => onAsk({ kind: 'remind-all' })}
          />
        ) : null}
      </FloatingInputSection>
      <FloatingInputSection border={signers.length > 0}>
        <ListItemDefault
          as="button"
          icon={<DashboardIcon name="plus-outline" size={14} />}
          mainText="Add a new signer"
          onClick={() => onAsk({ kind: 'add' })}
        />
        <ListItemDefault
          as="button"
          icon={<DashboardIcon name="envelope-outline" size={14} />}
          mainText="Send without signatures"
          disabled={!sendable || signed === signers.length}
          onClick={onSendWithout}
        />
      </FloatingInputSection>
      {signers.length > 0 ? (
        <FloatingInputSection>
          <ListItemDefault
            as="button"
            icon={<DashboardIcon name="x-circle-outline" size={14} />}
            mainText="Cancel signature request"
            danger
            onClick={() => onAsk({ kind: 'cancel' })}
          />
        </FloatingInputSection>
      ) : null}
    </FloatingInput>
  )
}

export { CollaboratorsMenu, MenuUnder, MoreMenu, SignaturesMenu }
