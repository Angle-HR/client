'use client'

import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactElement,
  type Ref,
} from 'react'
import { createPortal, flushSync } from 'react-dom'

import { Tooltip } from '@/components/ui/tooltip'
import {
  variableStatus,
  variableText,
  variableToken,
  variableTokens,
  variableTooltip,
  type VariableData,
  type VariableStatus,
} from '@/lib/applications/email-variables'

import type { AnchorRect } from '@/components/jobs/floating'

/**
 * Figma's Email/Variables (10224:289963): 14px tall, 2px in and between, a
 * 12px Fira Code Medium name, a 10px icon for the three states that need
 * something, and a darker fill on hover. Resolved has 3px corners; the rest 4.
 */
const CHIP_BASE =
  'mx-[1px] inline-flex h-[14px] cursor-pointer items-center gap-[2px] p-[2px] align-baseline font-mono text-[12px] leading-[10px] font-medium whitespace-nowrap transition-colors duration-100 select-none'

const CHIP_LOOK: Record<VariableStatus, string> = {
  resolved:
    'rounded-xs-3 bg-bg-transparent-green-accent-lighter text-text-tags-teal hover:bg-bg-tags-teal',
  input:
    'rounded-xs-4 bg-bg-transparent-blue-accent-lighter text-text-tags-blue hover:bg-bg-tags-blue',
  missing: 'rounded-xs-4 bg-bg-warning text-text-tags-yellow hover:bg-bg-avatar-yellow',
  invalid: 'rounded-xs-4 bg-bg-danger text-text-tags-red hover:bg-bg-avatar-red',
}

const CHIP_ICON: Partial<Record<VariableStatus, string>> = {
  input: 'plus-circle-solid',
  missing: 'exclamation-triangle-solid',
  invalid: 'exclamation-triangle-solid',
}

/**
 * What a copy from the message puts on the clipboard beside the plain text: the
 * text with its variables as `{{key}}`, so a paste in this app brings back the
 * chips. Other apps get the plain text, as the chips show it. Not in Figma.
 */
const MESSAGE_CLIPBOARD_TYPE = 'application/x-openhr-message'

/** Typed to open a menu: `{` the variables, `/` the templates and variables. */
type EditorTrigger = '{' | '/'

interface MessageEditorHandle {
  focus: () => void
  /** The caret after the last words, as a click under them puts it. */
  focusEnd: () => void
  /** Puts a variable where the caret was, in place of the `{` or `/` that opened the menu. */
  insertVariable: (key: string) => void
  /** Gives the n-th variable a fallback (or, for an input, its value). */
  setFallback: (index: number, fallback: string) => void
  /** Swaps the n-th variable for another, keeping its fallback. */
  replaceVariable: (index: number, key: string) => void
  removeVariable: (index: number) => void
  /** Forgets the `{` or `/` a menu was opened with, when it closes without a pick. */
  clearTrigger: () => void
}

interface MessageEditorProps {
  value: string
  onChange: (next: string) => void
  data: VariableData
  'aria-label': string
  /**
   * A `{` or `/` was typed. The new text is already on screen, so `measure`
   * gives where the caret is now, not where it was before the box resized.
   */
  onTrigger: (trigger: EditorTrigger, measure: () => AnchorRect) => void
  /** A variable was clicked: which one (in order), and where it is drawn. */
  onVariable: (index: number, at: AnchorRect) => void
  className?: string
  ref?: Ref<MessageEditorHandle>
}

function rectOf(element: Element): AnchorRect {
  const { top, left, right, bottom } = element.getBoundingClientRect()
  return { top, left, right, bottom }
}

/** The caret's box, or the editor's when the browser can't measure it (empty lines, jsdom). */
function caretRect(range: Range, fallback: Element): AnchorRect {
  const rects = typeof range.getClientRects === 'function' ? range.getClientRects() : null
  const box =
    rects?.[0] ??
    (typeof range.getBoundingClientRect === 'function' ? range.getBoundingClientRect() : null)
  if (box && (box.width > 0 || box.height > 0)) {
    return { top: box.top, left: box.left, right: box.right, bottom: box.bottom }
  }
  return rectOf(fallback)
}

function iconNode(name: string): HTMLSpanElement {
  const icon = document.createElement('span')
  icon.setAttribute('aria-hidden', 'true')
  icon.className = 'inline-block size-[10px] shrink-0 bg-current'
  // The icon files keep their 16px frame, so the glyph lands at Figma's 8px.
  const url = `url(/dashboard/icons/${name}.svg)`
  icon.style.maskImage = url
  icon.style.webkitMaskImage = url
  icon.style.maskSize = 'contain'
  icon.style.maskRepeat = 'no-repeat'
  icon.style.maskPosition = 'center'
  return icon
}

/** Draws one chip for `raw` (`{{key}}` or `{{key|fallback}}`), in place or new. */
function paintChip(chip: HTMLElement, raw: string, data: VariableData): void {
  const token = variableTokens(raw)[0]
  if (!token) return
  const status = variableStatus(token, data)
  const text = variableText(token, data)
  const look = `${CHIP_BASE} ${CHIP_LOOK[status]}`
  const icon = CHIP_ICON[status] ?? ''
  if (
    chip.dataset.token === raw &&
    chip.className === look &&
    chip.dataset.icon === icon &&
    chip.dataset.text === text
  ) {
    return
  }
  chip.dataset.token = raw
  chip.dataset.status = status
  chip.dataset.icon = icon
  chip.dataset.text = text
  chip.className = look
  chip.contentEditable = 'false'
  chip.setAttribute('aria-label', `${text}, ${variableTooltip(token, data)}`)
  const label = document.createElement('span')
  label.textContent = text
  // Figma's Invalid: a wavy underline.
  // The chip sits on the line by its words, not by the icon before them.
  label.className = `self-baseline ${status === 'invalid' ? 'underline decoration-wavy' : ''}`
  chip.replaceChildren(...(icon ? [iconNode(icon), label] : [label]))
}

function chipFor(raw: string, data: VariableData): HTMLSpanElement {
  const chip = document.createElement('span')
  paintChip(chip, raw, data)
  return chip
}

/** Words as text and variables as chips. */
function nodesFor(value: string, data: VariableData): Node[] {
  const parts: Node[] = []
  let last = 0
  for (const token of variableTokens(value)) {
    if (token.start > last) parts.push(document.createTextNode(value.slice(last, token.start)))
    parts.push(chipFor(token.raw, data))
    last = token.end
  }
  if (last < value.length) parts.push(document.createTextNode(value.slice(last)))
  return parts
}

/** Draws the text, with a `<br>` that keeps a last empty line. */
function draw(root: HTMLElement, value: string, data: VariableData): void {
  const end = document.createElement('br')
  end.dataset.end = ''
  root.replaceChildren(...nodesFor(value, data), end)
}

/**
 * The text back from what is drawn, line breaks as `\n`: chips as `{{key}}`,
 * or as they show (`shown`), for the plain text other apps get.
 */
function read(root: Node, chips: 'token' | 'shown' = 'token'): string {
  let out = ''
  for (const node of root.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.nodeValue ?? ''
    } else if (node instanceof HTMLElement) {
      if (node.dataset.token)
        out += chips === 'token' ? node.dataset.token : (node.dataset.text ?? '')
      else if (node.tagName === 'BR') out += node.dataset.end === undefined ? '\n' : ''
      else {
        // A line a browser wrapped in its own <div>.
        if (out !== '' && !out.endsWith('\n')) out += '\n'
        out += read(node, chips)
      }
    }
  }
  return out.replace(/\u00a0/g, ' ')
}

function insertText(text: string): void {
  // execCommand keeps the browser's undo; jsdom and old browsers lack it.
  if (
    typeof document.execCommand === 'function' &&
    document.execCommand('insertText', false, text)
  ) {
    return
  }
  const selection = window.getSelection()
  if (!selection?.rangeCount) return
  const range = selection.getRangeAt(0)
  range.deleteContents()
  const node = document.createTextNode(text)
  range.insertNode(node)
  range.setStartAfter(node)
  range.collapse(true)
  selection.removeAllRanges()
  selection.addRange(range)
}

/**
 * The message, with Figma's variables drawn as chips in the text (10670:731862).
 * Plain text in and out: a chip is `{{key}}` in `value`. Typing `{` opens the
 * variables menu and `/` (at the start of a word) the templates and
 * variables; a click on a chip opens its fallback.
 */
function MessageEditor({
  value,
  onChange,
  data,
  'aria-label': ariaLabel,
  onTrigger,
  onVariable,
  className = '',
  ref,
}: MessageEditorProps): ReactElement {
  const rootRef = useRef<HTMLDivElement>(null)
  // The text last drawn or read, so a re-render only redraws for a new value.
  const shown = useRef<string | null>(null)
  // Where a typed `{` or `/` is (the caret just after it), while its menu is open.
  const trigger = useRef<Range | null>(null)
  // Where the caret was last, for the toolbar's Variables menu.
  const caret = useRef<Range | null>(null)
  const [hover, setHover] = useState<{ text: string; at: AnchorRect } | null>(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    if (shown.current !== value) {
      draw(root, value, data)
      shown.current = value
      trigger.current = null
      caret.current = null
      return
    }
    // Same text: the data may have arrived since, so repaint the chips.
    for (const chip of root.querySelectorAll<HTMLElement>('[data-token]')) {
      paintChip(chip, chip.dataset.token ?? '', data)
    }
  })

  function emit(): void {
    const root = rootRef.current
    if (!root) return
    let next = read(root)
    // An editor a browser emptied keeps one <br>: that is no text, not a line.
    if (next === '\n' && root.childNodes.length === 1) next = ''
    shown.current = next
    onChange(next)
  }

  function saveCaret(): void {
    const root = rootRef.current
    const selection = window.getSelection()
    if (!root || !selection?.rangeCount) return
    const range = selection.getRangeAt(0)
    if (root.contains(range.startContainer)) caret.current = range.cloneRange()
  }

  function chipAt(index: number): HTMLElement | null {
    return rootRef.current?.querySelectorAll<HTMLElement>('[data-token]')[index] ?? null
  }

  function placeAfter(node: Node): void {
    const selection = window.getSelection()
    if (!selection) return
    const range = document.createRange()
    range.setStartAfter(node)
    range.collapse(true)
    selection.removeAllRanges()
    selection.addRange(range)
    caret.current = range.cloneRange()
  }

  useImperativeHandle(ref, () => ({
    focus() {
      const root = rootRef.current
      if (!root) return
      root.focus()
      // Back where the caret was before a menu took focus.
      const range = trigger.current ?? caret.current
      const selection = window.getSelection()
      if (range && selection && root.contains(range.startContainer)) {
        selection.removeAllRanges()
        selection.addRange(range.cloneRange())
      }
    },
    focusEnd() {
      const root = rootRef.current
      const selection = window.getSelection()
      if (!root || !selection) return
      root.focus()
      const range = document.createRange()
      const end = root.lastChild
      range.selectNodeContents(root)
      if (end instanceof HTMLElement && end.dataset.end !== undefined) range.setEndBefore(end)
      range.collapse(false)
      selection.removeAllRanges()
      selection.addRange(range)
      caret.current = range.cloneRange()
    },
    insertVariable(key) {
      const root = rootRef.current
      if (!root) return
      let range = trigger.current ?? caret.current
      if (range && !root.contains(range.startContainer)) range = null
      if (!range) {
        range = document.createRange()
        const end = root.lastChild
        if (end instanceof HTMLElement && end.dataset.end !== undefined) range.setStartBefore(end)
        else range.selectNodeContents(root)
        range.collapse(range.startContainer === root && !end)
      }
      if (
        trigger.current &&
        range.startContainer.nodeType === Node.TEXT_NODE &&
        range.startOffset > 0
      ) {
        // Take out the `{` or `/` the menu was opened with.
        range.setStart(range.startContainer, range.startOffset - 1)
      }
      trigger.current = null
      range.deleteContents()
      const chip = chipFor(variableToken(key), data)
      range.insertNode(chip)
      root.focus()
      placeAfter(chip)
      emit()
    },
    setFallback(index, fallback) {
      const chip = chipAt(index)
      const token = variableTokens(chip?.dataset.token ?? '')[0]
      if (!chip || !token) return
      paintChip(chip, variableToken(token.key, fallback), data)
      emit()
    },
    replaceVariable(index, key) {
      const chip = chipAt(index)
      const token = variableTokens(chip?.dataset.token ?? '')[0]
      if (!chip || !token) return
      paintChip(chip, variableToken(key, token.fallback), data)
      emit()
    },
    removeVariable(index) {
      chipAt(index)?.remove()
      emit()
    },
    clearTrigger() {
      trigger.current = null
    },
  }))

  function onInput(event: FormEvent<HTMLDivElement>): void {
    const root = event.currentTarget
    const typed = (event.nativeEvent as InputEvent).data
    // Drawn at once for a character that opens a menu: the first one can
    // resize the box, which moves the line the menu has to open beside.
    if (typed === '{' || typed === '/') flushSync(emit)
    else emit()
    saveCaret()
    if (typed !== '{' && typed !== '/') return
    const selection = window.getSelection()
    if (!selection?.rangeCount) return
    const range = selection.getRangeAt(0).cloneRange()
    if (typed === '/') {
      // Only at the start of a word, so a link's slashes don't open it.
      const text = range.startContainer.nodeValue ?? ''
      const before = text[range.startOffset - 2]
      if (before !== undefined && !/\s/.test(before)) return
    }
    trigger.current = range
    onTrigger(typed, () => caretRect(range, root))
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      // A line break as text, not the <div> a browser would add.
      event.preventDefault()
      insertText('\n')
      emit()
    }
  }

  /** The selected part of the message, or null when nothing in it is selected. */
  function selectedPart(): DocumentFragment | null {
    const root = rootRef.current
    const selection = window.getSelection()
    if (!root || !selection?.rangeCount) return null
    const range = selection.getRangeAt(0)
    if (range.collapsed || !root.contains(range.commonAncestorContainer)) return null
    return range.cloneContents()
  }

  function onCopy(event: ClipboardEvent<HTMLDivElement>): boolean {
    const part = selectedPart()
    if (!part) return false
    event.preventDefault()
    event.clipboardData.setData('text/plain', read(part, 'shown'))
    event.clipboardData.setData(MESSAGE_CLIPBOARD_TYPE, read(part))
    return true
  }

  function onCut(event: ClipboardEvent<HTMLDivElement>): void {
    if (!onCopy(event)) return
    // execCommand keeps the browser's undo; jsdom and old browsers lack it.
    if (!(typeof document.execCommand === 'function' && document.execCommand('delete'))) {
      window.getSelection()?.getRangeAt(0).deleteContents()
    }
    emit()
  }

  /** Puts text with variables in place of the selection, the variables as chips. */
  function insertWithChips(text: string): void {
    const root = rootRef.current
    const selection = window.getSelection()
    if (!root || !selection?.rangeCount) return
    const range = selection.getRangeAt(0)
    if (!root.contains(range.startContainer)) return
    range.deleteContents()
    const parts = nodesFor(text, data)
    const last = parts.at(-1)
    const fragment = document.createDocumentFragment()
    fragment.append(...parts)
    range.insertNode(fragment)
    if (last) placeAfter(last)
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>): void {
    // Plain text only: no styles from another page. Text copied from a message
    // here keeps its variables, and `{{key}}` from anywhere becomes a chip.
    event.preventDefault()
    const text = (
      event.clipboardData.getData(MESSAGE_CLIPBOARD_TYPE) ||
      event.clipboardData.getData('text/plain')
    ).replace(/\r\n?/g, '\n')
    // Text alone goes in through the browser, which keeps its undo; chips can't.
    if (variableTokens(text).length > 0) insertWithChips(text)
    else insertText(text)
    emit()
  }

  function chipOf(target: EventTarget | null): HTMLElement | null {
    return target instanceof Element ? target.closest<HTMLElement>('[data-token]') : null
  }

  return (
    <>
      <div
        ref={rootRef}
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        contentEditable
        suppressContentEditableWarning
        spellCheck
        onInput={onInput}
        onKeyDown={onKeyDown}
        onKeyUp={saveCaret}
        onMouseUp={saveCaret}
        onBlur={saveCaret}
        onCopy={onCopy}
        onCut={onCut}
        onPaste={onPaste}
        onDrop={(event) => event.preventDefault()}
        onClick={(event) => {
          const chip = chipOf(event.target)
          const root = rootRef.current
          if (!chip || !root) return
          const index = [...root.querySelectorAll('[data-token]')].indexOf(chip)
          setHover(null)
          onVariable(index, rectOf(chip))
        }}
        onPointerOver={(event) => {
          const chip = chipOf(event.target)
          const token = variableTokens(chip?.dataset.token ?? '')[0]
          setHover(chip && token ? { text: variableTooltip(token, data), at: rectOf(chip) } : null)
        }}
        onPointerLeave={() => setHover(null)}
        className={`whitespace-pre-wrap break-words outline-none ${className}`}
      />
      {/* Figma's hover state: a Tool tip over the chip with its name or what it needs. */}
      {hover && typeof document !== 'undefined'
        ? createPortal(
            <Tooltip
              className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-full"
              style={{ top: hover.at.top - 4, left: (hover.at.left + hover.at.right) / 2 }}
            >
              {hover.text}
            </Tooltip>,
            document.body,
          )
        : null}
    </>
  )
}

export { MESSAGE_CLIPBOARD_TYPE, MessageEditor }
export type { EditorTrigger, MessageEditorHandle, MessageEditorProps }
