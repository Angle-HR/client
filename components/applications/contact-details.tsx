'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type ReactElement } from 'react'

import { LINK_META } from '@/components/applications/candidate-links'
import { CopyIcon, useCopied } from '@/components/applications/copy-icon'
import { useAnchor } from '@/components/applications/events/pickers'
import { PhoneField } from '@/components/careers/phone-field'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, underOrOver } from '@/components/jobs/floating'
import {
  Button,
  IconButton,
  ListItemButton,
  ListItemDefault,
  TextButton,
  TextInput,
} from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { HelperText } from '@/components/ui/input/helper-text'
import { useDismiss } from '@/components/ui/shared/use-dismiss'
import {
  CONTACT_KINDS,
  CONTACT_TEXT,
  contactKey,
  isProfile,
  readContact,
  type ContactInfo,
  type ContactKind,
} from '@/lib/applications/contact-info'
import { useChangeContactInfo } from '@/lib/mutations'

import type { JobToastState } from '@/components/jobs/job-toast'
import type { ApplicantDetail, ApplicantLink } from '@/lib/applications/api'
import type { CandidateContact } from '@/lib/applications/contact'

const capital = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1)

/** The API's links and any the candidate typed into an answer, each once. */
function candidateLinks(
  fromApi: ReadonlyArray<ApplicantLink>,
  fromAnswers: ReadonlyArray<ApplicantLink>,
): ApplicantLink[] {
  const seen = new Set<string>()
  return [...fromApi, ...fromAnswers].filter((link) => {
    const key = contactKey(link.url)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Figma's order for the profile buttons: LinkedIn, Twitter (X), GitHub. */
const PROFILE_ORDER: ReadonlyArray<ApplicantLink['kind']> = ['linkedin', 'x', 'github']

function toUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`
}

/**
 * Figma's List Item/Button hover button (2336:64713): a 24px light-w-hover
 * IconButton at the row's end, with no tooltip. The icon and the copying are
 * the code's own; Figma's button has a placeholder.
 */
function CopyButton({
  value,
  what,
  onNotify,
}: {
  value: string
  /** "phone number", "email address", "link". */
  what: string
  onNotify?: (message: string) => void
}): ReactElement {
  const { copied, showCopied } = useCopied()
  return (
    <IconButton
      variant="light-w-hover"
      size="sm"
      aria-label={`Copy ${what}`}
      icon={<CopyIcon copied={copied} />}
      onClick={() => {
        void navigator.clipboard.writeText(value).then(
          () => {
            showCopied()
            onNotify?.(`${capital(what)} copied`)
          },
          () => onNotify?.(`Couldn’t copy the ${what}`),
        )
      }}
    />
  )
}

interface ContactFormProps {
  kind: ContactKind
  /** What's being edited; none to add one. */
  item?: ContactInfo
  /** The candidate's country, for a number typed without its code. */
  country: string
  /** Whether it's among the contact details already. */
  isThere: (value: string) => boolean
  saving: boolean
  /** Why the server didn't take it. */
  problem: string
  onSave: (next: Omit<ContactInfo, 'id'>) => void
  onRemove?: () => void
  onCancel: () => void
}

/**
 * One detail being added or edited, in the place where it will sit. Save is
 * never greyed out: it says what's wrong. Enter saves, and Escape cancels.
 */
function ContactForm({
  kind,
  item,
  country,
  isThere,
  saving,
  problem,
  onSave,
  onRemove,
  onCancel,
}: ContactFormProps): ReactElement {
  const id = useId()
  const errorId = `${id}-error`
  const form = useRef<HTMLFormElement>(null)
  const [value, setValue] = useState(item?.value ?? '')
  const [error, setError] = useState('')
  const text = CONTACT_TEXT[kind]
  const message = error || problem

  useEffect(() => {
    const field = document.getElementById(id)
    // The group input's id is its first field's, or the box around them.
    const input = field?.matches('input') ? field : field?.querySelector('input')
    input?.focus()
  }, [id])
  useDismiss(true, { inside: [form], outsidePress: false, onDismiss: onCancel })

  function change(next: string): void {
    setValue(next)
    setError('')
  }

  function submit(event: FormEvent): void {
    event.preventDefault()
    if (saving) return
    const next = readContact(kind, value)
    if (!next) return setError(text.error)
    if (item && next.value === item.value) return onCancel()
    if (isThere(next.value))
      return setError(
        `This ${kind === 'phone' ? 'number' : kind === 'email' ? 'address' : 'link'} is already here.`,
      )
    onSave(next)
  }

  return (
    <form
      ref={form}
      noValidate
      aria-label={`${item ? 'Edit' : 'Add'} ${text.noun}`}
      onSubmit={submit}
      className="flex flex-col gap-[12px] py-[2px]"
    >
      <div className="flex flex-col gap-6">
        {kind === 'phone' ? (
          <PhoneField
            id={id}
            label={text.label}
            defaultCountry={country}
            value={value}
            onChange={change}
            placeholder={text.placeholder}
            invalid={message !== ''}
            autoComplete="off"
            aria-label={text.label}
            aria-describedby={message ? errorId : undefined}
          />
        ) : (
          <TextInput
            id={id}
            type={kind === 'email' ? 'email' : 'text'}
            autoComplete="off"
            aria-label={text.label}
            aria-describedby={message ? errorId : undefined}
            showHelper={false}
            invalid={message !== ''}
            showPrefixIcon
            prefixIcon={<DashboardIcon name={text.icon} size={14} />}
            placeholder={text.placeholder}
            value={value}
            onChange={(event) => change(event.target.value)}
          />
        )}
        {message ? (
          <span role="alert" className="flex">
            <HelperText id={errorId} state="error">
              {message}
            </HelperText>
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-[6px]">
        <Button type="submit" variant="primary" accent="blue" size="sm" loading={saving}>
          Save
        </Button>
        <Button variant="secondary" size="sm" disabled={saving} onClick={onCancel}>
          Cancel
        </Button>
        {onRemove ? (
          <IconButton
            variant="light-w-hover"
            size="sm"
            className="ml-auto"
            aria-label={`Remove ${text.noun}`}
            tooltip="Remove"
            disabled={saving}
            icon={<DashboardIcon name="trash-solid" size={14} />}
            onClick={onRemove}
          />
        ) : null}
      </div>
    </form>
  )
}

interface ContactDetailsProps {
  jobId: string
  detail: ApplicantDetail
  contact: CandidateContact
  /** Whether details can be added, and the added ones changed. */
  canEdit: boolean
  onCompose?: () => void
  onNotify?: (message: string) => void
  onToast?: (toast: Omit<JobToastState, 'id'>) => void
}

/**
 * The contact details. Figma (10670:729730): List Item/Button rows 2px apart
 * (phone, email, website), then the profiles as 32px light-w-hover
 * IconButtons, 2px apart. On hover each row shows its button: here, Copy.
 *
 * Figma draws "Add more info" with nothing behind it, so its flow is ours
 * (31 Dec): the button lists what can be added; picking one puts its field in
 * the button's place. What the team adds sits with the candidate's own
 * details, which can't be changed, and has a pencil. An added profile is only
 * an icon, so its edit is in the list. Every change can be undone.
 */
function ContactDetails({
  jobId,
  detail,
  contact,
  canEdit,
  onCompose,
  onNotify,
  onToast,
}: ContactDetailsProps): ReactElement {
  const change = useChangeContactInfo(jobId, detail.id)
  const { button, anchor, toggle, close } = useAnchor<HTMLButtonElement>()
  const [form, setForm] = useState<{ kind: ContactKind; item?: ContactInfo } | null>(null)
  // The button isn't there while its form is, so it takes focus once it's back.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !form) button.current?.focus({ preventScroll: true })
    wasOpen.current = form !== null
  }, [form, button])

  const canAdd = canEdit && detail.contactInfo !== null
  const added = detail.contactInfo ?? []
  const links = candidateLinks(detail.links, contact.links)
  const websites = links.filter((link) => link.kind === 'website')
  const profiles = PROFILE_ORDER.flatMap((kind) => [
    ...links.filter((link) => link.kind === kind),
    ...added.flatMap((item) => (item.kind === kind ? [{ kind, url: item.value }] : [])),
  ])
  const editable = added.filter((item) => isProfile(item.kind))
  const kinds = CONTACT_KINDS.filter(
    (kind) => !isProfile(kind) || !profiles.some((profile) => profile.kind === kind),
  )

  function open(kind: ContactKind, item?: ContactInfo): void {
    close()
    change.reset()
    setForm({ kind, item })
  }

  function shut(): void {
    setForm(null)
    change.reset()
  }

  function isThere(value: string): boolean {
    const key = contactKey(value)
    return [
      contact.phone,
      detail.email,
      ...links.map((link) => link.url),
      ...added.filter((item) => item.id !== form?.item?.id).map((item) => item.value),
    ].some((other) => contactKey(other) === key)
  }

  /** Undo works on the list as it is by then, so nothing added since is lost. */
  function done(message: string, undo: (items: ContactInfo[]) => ContactInfo[]): void {
    shut()
    onToast?.({
      kind: 'done',
      message,
      onUndo: () =>
        change.mutate(undo, {
          onError: () => onNotify?.('Couldn’t undo that. Try again.'),
        }),
    })
  }

  function save(next: Omit<ContactInfo, 'id'>): void {
    const before = form?.item
    const after = { ...next, id: before?.id ?? crypto.randomUUID() }
    const swap = (to: ContactInfo) => (items: ContactInfo[]) =>
      items.map((item) => (item.id === to.id ? to : item))
    change.mutate(before ? swap(after) : (items) => [...items, after], {
      onSuccess: () =>
        done(
          `${CONTACT_TEXT[after.kind].label} ${before ? 'updated' : 'added'}`,
          before ? swap(before) : (items) => items.filter((item) => item.id !== after.id),
        ),
    })
  }

  function remove(gone: ContactInfo): void {
    const at = added.findIndex((item) => item.id === gone.id)
    change.mutate((items) => items.filter((item) => item.id !== gone.id), {
      onSuccess: () =>
        done(`${CONTACT_TEXT[gone.kind].label} removed`, (items) => items.toSpliced(at, 0, gone)),
    })
  }

  const contactForm = form ? (
    <ContactForm
      key={form.item?.id ?? form.kind}
      kind={form.kind}
      item={form.item}
      country={detail.country}
      isThere={isThere}
      saving={change.isPending}
      problem={change.isError ? 'That didn’t save. Try again.' : ''}
      onSave={save}
      onRemove={form.item ? () => remove(form.item!) : undefined}
      onCancel={shut}
    />
  ) : null

  /** What the team added of one kind, under the candidate's own. */
  function addedRows(kind: ContactKind): ReactElement[] {
    const { icon, noun } = CONTACT_TEXT[kind]
    const what = kind === 'website' ? 'link' : noun
    return added
      .filter((item) => item.kind === kind)
      .map((item) =>
        form?.item?.id === item.id ? (
          <div key={item.id} className="pb-[8px]">
            {contactForm}
          </div>
        ) : (
          <ListItemButton
            key={item.id}
            // An added email isn't where Compose writes to, so it only shows.
            as={kind === 'email' ? 'static' : 'row'}
            href={kind === 'phone' ? `tel:${item.value}` : item.value}
            target={kind === 'website' ? '_blank' : undefined}
            mainText={item.value}
            icon={<DashboardIcon name={icon} size={14} />}
            button={canAdd ? 'two' : 'one'}
            trailingButton={<CopyButton value={item.value} what={what} onNotify={onNotify} />}
            trailingButton2={
              <IconButton
                variant="light-w-hover"
                size="sm"
                aria-label={`Edit ${noun} ${item.value}`}
                icon={<DashboardIcon name="pencil-solid" size={14} />}
                onClick={() => open(kind, item)}
              />
            }
          />
        ),
      )
  }

  // A row's edit takes that row's place; anything else, the button's.
  const inPlace = form?.item !== undefined && !isProfile(form.item.kind)

  return (
    <>
      <div className="flex flex-col gap-[2px]">
        {contact.phone ? (
          <ListItemButton
            as="row"
            href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
            mainText={contact.phone}
            icon={<DashboardIcon name="phone-solid" size={14} />}
            trailingButton={
              <CopyButton value={contact.phone} what="phone number" onNotify={onNotify} />
            }
          />
        ) : null}
        {addedRows('phone')}
        {detail.email ? (
          <ListItemButton
            as={onCompose ? 'row' : 'static'}
            onClick={onCompose}
            mainText={detail.email}
            icon={<DashboardIcon name="envelope-solid" size={14} />}
            trailingButton={
              <CopyButton value={detail.email} what="email address" onNotify={onNotify} />
            }
          />
        ) : null}
        {addedRows('email')}
        {websites.map((link) => (
          <ListItemButton
            key={link.url}
            as="row"
            href={toUrl(link.url)}
            target="_blank"
            mainText={link.url}
            icon={<DashboardIcon name={LINK_META[link.kind].icon} size={14} />}
            trailingButton={<CopyButton value={toUrl(link.url)} what="link" onNotify={onNotify} />}
          />
        ))}
        {addedRows('website')}
        {profiles.length > 0 ? (
          <div className="flex items-center gap-[2px]">
            {profiles.map((link) => (
              <IconButton
                key={link.url}
                href={toUrl(link.url)}
                target="_blank"
                variant="light-w-hover"
                size="md"
                aria-label={LINK_META[link.kind].label}
                icon={<DashboardIcon name={LINK_META[link.kind].icon} size={14} />}
              />
            ))}
          </div>
        ) : null}
      </div>
      {form && !inPlace ? (
        contactForm
      ) : canAdd ? (
        <TextButton
          ref={button}
          size="md"
          wrapped
          underline="never"
          className="self-start"
          aria-haspopup="listbox"
          aria-expanded={anchor !== null}
          iconRight={<DashboardIcon name="plus-solid" size={11} />}
          iconRightSize={11}
          onClick={toggle}
        >
          Add more info
        </TextButton>
      ) : null}
      {anchor ? (
        <Floating
          anchor={anchor}
          place={(size) => underOrOver(anchor, size)}
          inside={[button]}
          returnFocus={() => button.current}
          onClose={close}
        >
          <FloatingInput width={180} listProps={{ 'aria-label': 'Add more info' }}>
            <FloatingInputSection border={editable.length > 0}>
              {kinds.map((kind) => (
                <ListItemDefault
                  key={kind}
                  mainText={CONTACT_TEXT[kind].label}
                  icon={<DashboardIcon name={CONTACT_TEXT[kind].icon} size={14} />}
                  onClick={() => open(kind)}
                />
              ))}
            </FloatingInputSection>
            {editable.length > 0 ? (
              <FloatingInputSection>
                {editable.map((item) => (
                  <ListItemDefault
                    key={item.id}
                    mainText={`Edit ${CONTACT_TEXT[item.kind].label}`}
                    icon={<DashboardIcon name="pencil-solid" size={14} />}
                    onClick={() => open(item.kind, item)}
                  />
                ))}
              </FloatingInputSection>
            ) : null}
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

export { ContactDetails }
export type { ContactDetailsProps }
