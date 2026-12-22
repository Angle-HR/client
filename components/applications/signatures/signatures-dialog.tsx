'use client'

import { useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react'

import { SignatureEditor } from '@/components/applications/signatures/signature-editor'
import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor } from '@/components/jobs/floating'
import {
  Button,
  Divider,
  IconButton,
  ListItemDefault,
  Modal,
  ModalActions,
  SidebarItem,
  Tag,
  TextButton,
  TextInput,
} from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { usePresence } from '@/components/ui/shared/use-presence'
import {
  NAME_MAX,
  cleanSignature,
  copyName,
  isBlankSignature,
  linkAddresses,
  type Signature,
  type SignatureBody,
} from '@/lib/applications/signatures'
import { apiMessage } from '@/lib/jobs/api'

import type { AnchorRect } from '@/components/jobs/floating'
import type { useSignatureActions } from '@/lib/mutations'

/** A new signature's row, until it is saved. Figma keeps "New signature" while it is named. */
const NEW = 'new'
const NEW_LABEL = 'New signature'
/** Not in Figma: pictures and all, so an email isn't weighed down by it. */
const HTML_MAX = 1_000_000

const MENU_MS = { open: 150, close: 100 }
/** The dialog's size before it has a form (Figma 10670:733797). */
const EMPTY_SIZE = { width: 500, height: 421 }

interface Editing {
  /** Null for one not saved yet. */
  id: string | null
  name: string
  html: string
  /** For a new one: whether it will be the default once saved. */
  isDefault: boolean
  /** For a new one: the row it goes under. */
  after?: string
}

interface SignaturesDialogProps {
  signatures: ReadonlyArray<Signature>
  /** The one the email being written ends with, which opens first. */
  usedId: string | null
  /** The composer's, so Undo still works once this has closed. */
  actions: ReturnType<typeof useSignatureActions>
  /** Ends the email with this one. */
  onUse: (id: string) => void
  /** Saved: the dialog is done. `before` is what it was, or null for a new one. */
  onSaved: (saved: Signature, before: Signature | null) => void
  onDeleted: (deleted: Signature) => void
  onClose: () => void
}

const edit = (signature: Signature): Editing => ({ ...signature })

/**
 * Figma's Signatures (10670:733797 empty, 10670:733873 the form): the
 * person's signatures on the left, and the chosen one's name and text on the
 * right. What the buttons under it do follows the chosen one (10670:734610):
 * "Set as default" only shows when it isn't the default.
 *
 * Not in Figma: the errors, "Use in this email" (Figma has no way to pick
 * which one an email ends with), and asking before edits are lost by going to
 * another signature, not only by closing.
 */
function SignaturesDialog({
  signatures,
  usedId,
  actions,
  onUse,
  onSaved,
  onDeleted,
  onClose,
}: SignaturesDialogProps): ReactElement {
  const { save, remove } = actions
  const [editing, setEditing] = useState<Editing | null>(() => {
    const first =
      signatures.find((item) => item.id === usedId) ??
      signatures.find((item) => item.isDefault) ??
      signatures[0]
    return first ? edit(first) : null
  })
  const [tried, setTried] = useState(false)
  const [failure, setFailure] = useState('')
  const [bodyError, setBodyError] = useState('')
  /** What to go on with once the edits are thrown away. */
  const [leaving, setLeaving] = useState<{ next: () => void } | null>(null)
  const [menu, setMenu] = useState<{ id: string; at: AnchorRect } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuMounted = usePresence(menuOpen, MENU_MS.close)
  const nameRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLDivElement>(null)

  const original = signatures.find((item) => item.id === editing?.id) ?? null
  const cleaned = useMemo(() => cleanSignature(editing?.html ?? ''), [editing?.html])
  const dirty =
    editing !== null &&
    (original
      ? editing.name !== original.name || cleaned !== original.html
      : editing.name.trim() !== '' || !isBlankSignature(cleaned))
  const isDefault = original ? original.isDefault : Boolean(editing?.isDefault)
  const busy = save.isPending || remove.isPending

  const nameError =
    editing && editing.name.trim().length > NAME_MAX
      ? 'Character limit exceeded'
      : tried && !editing?.name.trim()
        ? 'Enter a signature name'
        : undefined
  const htmlError =
    bodyError ||
    (cleaned.length > HTML_MAX
      ? 'This signature is too big. Use fewer or smaller pictures.'
      : tried && isBlankSignature(cleaned)
        ? 'Write your signature or add a picture'
        : '')

  // Figma draws the dialog on its way from the small size to the form's
  // (10670:733835). A clip opens from the small one's edges, so nothing inside
  // is laid out again as it grows.
  const wasEmpty = useRef(editing === null)
  const hasForm = editing !== null
  useLayoutEffect(() => {
    const grew = wasEmpty.current && hasForm
    wasEmpty.current = !hasForm
    const dialog = formRef.current?.closest<HTMLElement>('[role="dialog"]')
    if (!grew || !dialog?.animate) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    formRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 200,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    })
    if (still) return
    const x = Math.max(0, (dialog.offsetWidth - EMPTY_SIZE.width) / 2)
    const y = Math.max(0, (dialog.offsetHeight - EMPTY_SIZE.height) / 2)
    dialog.animate(
      [{ clipPath: `inset(${y}px ${x}px round 12px)` }, { clipPath: 'inset(0px 0px round 12px)' }],
      { duration: 250, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' },
    )
  }, [hasForm])

  function open(next: Editing | null): void {
    setEditing(next)
    setTried(false)
    setFailure('')
    setBodyError('')
  }

  /** Goes on, after asking when there are edits to lose. */
  function leave(next: () => void): void {
    if (busy) return
    if (dirty) setLeaving({ next })
    else next()
  }

  const fail = (cause: unknown): void =>
    setFailure(apiMessage(cause, 'That did not go through. Try again.'))

  function addNew(): void {
    leave(() => {
      // Figma draws the first one marked Default as it is written.
      open({ id: null, name: '', html: '', isDefault: signatures.length === 0 })
      requestAnimationFrame(() => nameRef.current?.focus())
    })
  }

  function submit(): void {
    if (!editing || busy) return
    setTried(true)
    setFailure('')
    setBodyError('')
    const html = cleanSignature(linkAddresses(cleaned))
    const name = editing.name.trim()
    if (!name || name.length > NAME_MAX || isBlankSignature(html) || html.length > HTML_MAX) return
    const body: SignatureBody = original
      ? { name, html }
      : { name, html, is_default: editing.isDefault }
    save.mutate(
      { id: editing.id, body },
      { onSuccess: (saved) => onSaved(saved, original), onError: fail },
    )
  }

  function setDefault(target: Signature | null): void {
    setFailure('')
    if (!target) setEditing((current) => current && { ...current, isDefault: true })
    else save.mutate({ id: target.id, body: { is_default: true } }, { onError: fail })
  }

  function duplicate(target: Signature): void {
    leave(() =>
      save.mutate(
        {
          id: null,
          body: {
            name: copyName(target.name),
            html: target.html,
            is_default: false,
            after: target.id,
          },
        },
        { onSuccess: (copy) => open(edit(copy)), onError: fail },
      ),
    )
  }

  function drop(target: Signature): void {
    if (busy) return
    const at = signatures.findIndex((item) => item.id === target.id)
    const next = signatures[at + 1] ?? signatures[at - 1] ?? null
    remove.mutate(target.id, {
      onSuccess: () => {
        if (editing?.id === target.id) open(next && edit(next))
        onDeleted(target)
      },
      onError: fail,
    })
  }

  function dropNew(): void {
    leave(() => {
      const back = signatures.find((item) => item.isDefault) ?? signatures[0]
      open(back ? edit(back) : null)
    })
  }

  /** Opens it, then puts the cursor where the menu's Rename or Edit says. */
  function start(target: Signature, where: 'name' | 'text'): void {
    const go = (): void => {
      if (editing?.id !== target.id) open(edit(target))
      requestAnimationFrame(() => {
        if (where === 'name') {
          nameRef.current?.focus()
          nameRef.current?.select()
        } else formRef.current?.querySelector<HTMLElement>('[role="textbox"]')?.focus()
      })
    }
    if (editing?.id === target.id) go()
    else leave(go)
  }

  if (leaving) {
    return (
      <Modal open width={400} gap={28} title="Discard Signature?" onClose={() => setLeaving(null)}>
        <p className="text-body-s leading-19_5 font-medium text-text-secondary">
          Your signature edits won’t be saved.
        </p>
        <ModalActions>
          <Button variant="primary" size="md" onClick={() => setLeaving(null)}>
            Keep editing
          </Button>
          <Button
            variant="primary"
            accent="red"
            size="md"
            onClick={() => {
              setLeaving(null)
              leaving.next()
            }}
          >
            Discard
          </Button>
        </ModalActions>
      </Modal>
    )
  }

  const icon = <DashboardIcon name="pencil-solid" size={14} />
  if (!editing) {
    return (
      <Modal key="signatures" open width={500} title="Signatures" icon={icon} onClose={onClose}>
        <div className="flex h-[340px] flex-col items-center justify-center gap-[16px]">
          <div className="flex flex-col items-center gap-[10px] text-center">
            <p className="text-body-m leading-21 font-semibold text-text-primary">
              No email signatures
            </p>
            <p className="text-body-s leading-19_5 text-text-secondary">
              You have not created any signatures.
            </p>
          </div>
          <Button
            variant="primary"
            accent="blue"
            size="sm"
            iconPrefix={<DashboardIcon name="pencil-solid" size={14} />}
            onClick={addNew}
          >
            Create first signature
          </Button>
        </div>
      </Modal>
    )
  }

  const rows: Array<{ id: string; label: string; isDefault: boolean; saved: Signature | null }> =
    signatures.map((item) => ({
      id: item.id,
      label: item.name,
      // The new one takes the mark as soon as it is chosen for it.
      isDefault: item.isDefault && !(editing.id === null && editing.isDefault),
      saved: item,
    }))
  if (editing.id === null)
    rows.unshift({ id: NEW, label: NEW_LABEL, isDefault: editing.isDefault, saved: null })
  const target = signatures.find((item) => item.id === menu?.id)

  function act(action: () => void): void {
    setMenuOpen(false)
    action()
  }

  return (
    <Modal
      key="signatures"
      open
      width={820}
      title="Signatures"
      icon={icon}
      onClose={() => leave(onClose)}
    >
      <p className="text-trim-cap text-body-s font-medium text-text-secondary">
        Create multiple signatures for your mailbox, and set up your default signature.
      </p>
      <div ref={formRef} className="flex h-[410px] py-[4px]">
        <div className="flex w-[202px] shrink-0 flex-col items-start gap-[8px]">
          <ul
            aria-label="Your signatures"
            className="flex max-h-full min-h-0 w-full flex-col gap-[2px] overflow-y-auto"
          >
            {rows.map((row) => {
              const active = row.id === (editing.id ?? NEW)
              const saved = row.saved
              return (
                <li key={row.id} className="group/signature relative shrink-0">
                  <SidebarItem
                    label={row.label}
                    active={active}
                    tag={row.isDefault ? <Tag size="xs" color="blue" label="Default" /> : undefined}
                    onClick={() => saved && !active && leave(() => open(edit(saved)))}
                    // Room for the ⋮, whose hover keeps the row's.
                    className={`pr-[29px]! ${active ? '' : 'group-hover/signature:bg-bg-transparent-lighter group-hover/signature:text-text-primary'}`}
                  />
                  {saved ? (
                    <button
                      type="button"
                      aria-label={`More options for ${row.label}`}
                      aria-haspopup="listbox"
                      aria-expanded={menuOpen && menu?.id === row.id}
                      onClick={(event) => {
                        const box = event.currentTarget.parentElement?.getBoundingClientRect()
                        if (!box) return
                        setMenu({ id: row.id, at: toAnchor(box) })
                        setMenuOpen(true)
                      }}
                      // A 24px target round Figma's 14px box.
                      className="absolute top-1/2 right-[3px] flex size-[22px] -translate-y-1/2 items-center justify-center rounded-xs-4 text-text-tertiary outline-none hover:text-text-primary focus-visible:outline-1 focus-visible:outline-bg-selection-controls-selected focus-visible:outline-solid aria-expanded:text-text-primary"
                    >
                      <DashboardIcon name="ellipsis-vertical-solid" size={12} />
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <TextButton
            size="sm"
            wrapped
            underline="never"
            className="shrink-0"
            iconRight={<DashboardIcon name="plus-solid" size={10} />}
            disabled={editing.id === null}
            onClick={addNew}
          >
            Add new
          </TextButton>
        </div>
        <div className="mx-[2px] flex w-[21px] shrink-0 justify-center">
          <Divider orientation="vertical" width="hairline" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between p-[12px]">
          <div className="flex min-h-0 flex-col gap-[24px] overflow-y-auto">
            <TextInput
              ref={nameRef}
              label="Signature name"
              placeholder="Professional, Short"
              value={editing.name}
              errorText={nameError}
              onChange={(event) => setEditing({ ...editing, name: event.target.value })}
            />
            <SignatureEditor
              key={editing.id ?? NEW}
              html={editing.html}
              error={htmlError}
              onError={setBodyError}
              onChange={(html) =>
                setEditing((current) =>
                  current && current.html !== html ? { ...current, html } : current,
                )
              }
            />
          </div>
          <div className="flex shrink-0 items-center justify-end gap-[8px] pt-[6px]">
            {failure ? (
              <p role="alert" className="min-w-0 flex-1 text-body-s leading-19_5 text-text-error">
                {failure}
              </p>
            ) : null}
            <IconButton
              variant="tertiary"
              size="sm"
              aria-label="Delete signature"
              tooltip="Delete"
              disabled={busy}
              onClick={() => (original ? drop(original) : dropNew())}
              icon={<DashboardIcon name="trash-solid" size={14} />}
            />
            <Button
              variant="secondary"
              size="sm"
              // A copy is of what is saved.
              disabled={!original || busy}
              onClick={() => original && duplicate(original)}
            >
              Duplicate
            </Button>
            <div className="flex h-[24px]">
              <Divider orientation="vertical" />
            </div>
            {isDefault ? null : (
              <Button
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => setDefault(original)}
              >
                Set as default
              </Button>
            )}
            <Button
              variant="primary"
              accent="blue"
              size="sm"
              disabled={(original !== null && !dirty) || remove.isPending}
              loading={save.isPending}
              onClick={submit}
            >
              {original ? 'Save changes' : 'Save'}
            </Button>
          </div>
        </div>
      </div>

      {menu && target && menuMounted ? (
        <Floating
          anchor={menu.at}
          onClose={() => setMenuOpen(false)}
          place={({ width, height }) => ({
            top:
              menu.at.bottom + 2 + height > window.innerHeight - 8
                ? menu.at.top - 2 - height
                : menu.at.bottom + 2,
            left: clampLeft(menu.at.right - width, width),
          })}
        >
          <FloatingInput
            width={146}
            inert={!menuOpen}
            listProps={{ 'aria-label': `Options for ${target.name}` }}
            // Out of the ⋮ it opened from, 14px in from the right.
            className={`origin-[calc(100%-14px)_0] transition-[opacity,scale] ease-out-strong motion-reduce:scale-100 ${
              menuOpen
                ? 'scale-100 opacity-100 duration-150 starting:scale-[0.97] starting:opacity-0 motion-reduce:starting:scale-100'
                : 'pointer-events-none scale-[0.97] opacity-0 duration-100'
            }`}
          >
            <FloatingInputSection>
              {target.id === usedId ? null : (
                <ListItemDefault
                  size={24}
                  withIcon={false}
                  mainText="Use in this email"
                  onClick={() => act(() => leave(() => onUse(target.id)))}
                />
              )}
              {target.isDefault ? null : (
                <ListItemDefault
                  size={24}
                  withIcon={false}
                  mainText="Set as default"
                  onClick={() => act(() => setDefault(target))}
                />
              )}
              <ListItemDefault
                size={24}
                withIcon={false}
                mainText="Edit"
                onClick={() => act(() => start(target, 'text'))}
              />
              <ListItemDefault
                size={24}
                withIcon={false}
                mainText="Rename"
                onClick={() => act(() => start(target, 'name'))}
              />
              <ListItemDefault
                size={24}
                withIcon={false}
                mainText="Duplicate"
                onClick={() => act(() => duplicate(target))}
              />
              <ListItemDefault
                size={24}
                withIcon={false}
                mainText="Delete"
                onClick={() => act(() => drop(target))}
              />
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </Modal>
  )
}

export { SignaturesDialog }
