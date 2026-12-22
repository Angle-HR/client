'use client'

import { useId, useRef, useState, type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor } from '@/components/jobs/floating'
import { Button, IconButton } from '@/components/ui'
import { FloatingInputSearch } from '@/components/ui/floating-input'
import { RichTextField } from '@/components/ui/rich-text-input'
import { SIGNATURE_TOOLBAR } from '@/components/ui/textarea/textarea.figma'
import { IMAGE_ACCEPT, cleanSignature, linkAddresses, linkFor } from '@/lib/applications/signatures'

import type { AnchorRect } from '@/components/jobs/floating'

/** Not in Figma: a picture travels inside every email, so it stays small. */
const IMAGE_MAX_BYTES = 500 * 1024
const IMAGE_TYPES = /^image\/(png|jpeg|webp)$/

/** Where the cursor is in the editor, or its end. */
function rangeIn(editor: HTMLElement): Range {
  const selection = window.getSelection()
  if (selection?.rangeCount && editor.contains(selection.anchorNode))
    return selection.getRangeAt(0).cloneRange()
  const range = document.createRange()
  range.selectNodeContents(editor)
  range.collapse(false)
  return range
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

interface SignatureEditorProps {
  html: string
  onChange: (html: string) => void
  error?: string
  onError: (message: string) => void
}

/**
 * The signature's text (Figma 10670:733873): the rich text field with bold,
 * italic, underline, link and picture. 159px empty, growing to 267 before it
 * scrolls. Web and email addresses become links when it is left (Figma
 * 10670:734262 draws them underlined). How a link is written and which
 * pictures fit aren't in Figma.
 */
function SignatureEditor({ html, onChange, error, onError }: SignatureEditorProps): ReactElement {
  const errorId = useId()
  const linkId = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  /** The editor and the selection the open popover or file picker is for. */
  const target = useRef<{ editor: HTMLElement; range: Range; link: Element | null } | null>(null)
  const [link, setLink] = useState<{
    at: AnchorRect
    value: string
    existing: boolean
    wrong: boolean
  } | null>(null)

  function aim(editor: HTMLElement): void {
    const range = rangeIn(editor)
    const node = range.commonAncestorContainer
    const found = (node instanceof Element ? node : node.parentElement)?.closest('a') ?? null
    const existing = found && editor.contains(found) ? found : null
    if (existing) range.selectNodeContents(existing)
    target.current = { editor, range, link: existing }
  }

  /** Puts the selection back, so the edit goes where it was made for. */
  function edit(command: 'createLink' | 'insertHTML' | 'unlink', value?: string): void {
    const at = target.current
    target.current = null
    if (!at) return
    at.editor.focus()
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(at.range)
    document.execCommand(command, false, value)
    onChange(at.editor.innerHTML)
  }

  function saveLink(): void {
    if (!link) return
    const href = linkFor(link.value)
    if (!href) {
      setLink({ ...link, wrong: true })
      return
    }
    setLink(null)
    if (target.current?.range.collapsed) {
      const anchor = document.createElement('a')
      anchor.href = href
      anchor.textContent = link.value.trim()
      edit('insertHTML', anchor.outerHTML)
    } else edit('createLink', href)
  }

  async function addImage(file: File | undefined): Promise<void> {
    const at = target.current
    target.current = null
    if (!file || !at) return
    if (!IMAGE_TYPES.test(file.type)) return onError('Use a PNG, JPG or WebP picture')
    if (file.size > IMAGE_MAX_BYTES) return onError('Use a picture under 500 KB')
    try {
      const image = document.createElement('img')
      image.src = await readImage(file)
      image.alt = file.name.replace(/\.[^.]+$/, '')
      // A block of its own, under the one the cursor is in, with its own grip.
      const block = document.createElement('p')
      block.append(image)
      let node: Node | null = at.range.endContainer
      while (node && node.parentNode !== at.editor) node = node.parentNode
      if (node) (node as ChildNode).after(block)
      else at.editor.append(block)
      onChange(at.editor.innerHTML)
      onError('')
    } catch {
      onError('That picture couldn’t be read. Try another.')
    }
  }

  return (
    <div className="flex flex-col gap-[6px]">
      <RichTextField
        aria-label="Signature"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        placeholder="Start typing your signature…"
        value={html}
        cleanHtml={cleanSignature}
        onChange={(next) => {
          // Typing again: a picture that was being picked was cancelled.
          target.current = null
          onChange(next)
        }}
        onBlur={() => {
          // Not while a link or picture is being added: it would lose its place.
          if (!target.current) onChange(linkAddresses(html))
        }}
        maxHeight={267}
        editorHeight={{ min: 103 }}
        tools={[
          {
            ...SIGNATURE_TOOLBAR.link,
            onClick: (editor, button) => {
              aim(editor)
              setLink({
                at: toAnchor(button.getBoundingClientRect()),
                value: target.current?.link?.getAttribute('href') ?? '',
                existing: Boolean(target.current?.link),
                wrong: false,
              })
            },
          },
          {
            ...SIGNATURE_TOOLBAR.image,
            onClick: (editor) => {
              aim(editor)
              fileInput.current?.click()
            },
          },
        ]}
        // Figma's links keep the text's colour; the picture is 44px tall.
        className="[&_[role=textbox]_a]:text-inherit! [&_img]:h-[44px] [&_img]:w-auto [&_img]:max-w-full [&_img]:object-contain"
      />
      {error ? (
        <p id={errorId} role="alert" className="text-body-xs leading-19_2 text-text-error">
          {error}
        </p>
      ) : null}
      <input
        ref={fileInput}
        type="file"
        hidden
        accept={IMAGE_ACCEPT}
        aria-label="Signature picture"
        onChange={(event) => {
          void addImage(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      {link ? (
        <Floating
          anchor={link.at}
          focusFirstItem={false}
          onClose={() => {
            target.current = null
            setLink(null)
          }}
          place={({ width }) => ({
            top: link.at.bottom + 6,
            left: clampLeft(link.at.left, width),
          })}
        >
          {/* Not in Figma: built as its Email/Fallback popover (10333:310506). */}
          <form
            role="dialog"
            aria-label="Link"
            className="flex w-[294px] flex-col gap-[18px] rounded-sm-8 bg-bg-secondary p-[12px] shadow-slots-small outline-[0.5px] -outline-offset-[0.5px] outline-border-transparent-medium"
            onSubmit={(event) => {
              event.preventDefault()
              event.stopPropagation()
              saveLink()
            }}
          >
            <div className="flex flex-col gap-[8px]">
              <label
                htmlFor={linkId}
                className="text-body-xs leading-19_2 font-medium text-text-primary"
              >
                Link
              </label>
              <FloatingInputSearch
                id={linkId}
                aria-label="Link"
                prefixIconName="link-outline"
                placeholder="yourwebsite.com"
                autoFocus
                invalid={link.wrong}
                value={link.value}
                onChange={(event) => setLink({ ...link, value: event.target.value, wrong: false })}
              />
              <p
                role={link.wrong ? 'alert' : undefined}
                className={`pl-[3px] text-body-xs leading-19_2 ${link.wrong ? 'text-text-error' : 'text-text-light'}`}
              >
                {link.wrong
                  ? 'Enter a web or email address'
                  : 'A web address, email or phone number (tel:)'}
              </p>
            </div>
            <div className="flex items-center justify-end gap-[6px]">
              {link.existing ? (
                <IconButton
                  variant="tertiary"
                  size="sm"
                  aria-label="Remove link"
                  tooltip="Remove"
                  onClick={() => {
                    setLink(null)
                    edit('unlink')
                  }}
                  icon={<DashboardIcon name="trash-outline" size={14} />}
                />
              ) : null}
              <Button variant="primary" size="sm" type="submit">
                Save
              </Button>
            </div>
          </form>
        </Floating>
      ) : null}
    </div>
  )
}

export { SignatureEditor }
