'use client'

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type CSSProperties,
  type FocusEventHandler,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'

import { safeHtml } from '@/lib/safe-html'
import { useSafeHtml } from '@/lib/use-safe-html'

import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { HIDE_NATIVE, Scrollbar } from '../list/scrollbar'
import { useInModal } from '../modal/in-modal'

import { pasteHtml, pasteText } from './paste-html'
import { TEXTAREA_LAYOUT, TEXTAREA_TOOLBAR, type TextareaState } from './textarea.figma'

type TextareaFieldState = TextareaState
type TextFormat = (typeof TEXTAREA_TOOLBAR.items)[number]['format']

/** A toolbar button that does something of its own, such as adding a link. */
interface ToolbarTool {
  label: string
  /** An icon file's name. */
  icon: string
  onClick: (editor: HTMLElement, button: HTMLElement) => void
}

interface TextareaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'children'> {
  /** Pins a Figma state (for docs and tests). Normally the field follows hover, focus and its text. */
  state?: TextareaFieldState
  /**
   * Figma's 📝 Show tool bar: Bold, Italic, Underline, Bulleted and Numbered
   * list. With it on, the field is a rich-text editor and its value is HTML.
   */
  showToolbar?: boolean
  /** The text as it changes: plain text, or HTML when the toolbar is on. */
  onValueChange?: (value: string) => void
  /** Figma's ✨ show-sec_actions: a button pinned to the top right (Tertiary, Blue, 24px). */
  action?: ReactNode
  /**
   * The text's own height in px, inside the toolbar and padding: it starts at
   * `min` and scrolls past `max`. The corner handle stops at `dragMax`, or at
   * `max` without one. Not in Figma, whose field grows from 80px;
   * for long text such as a job description. Rich text only.
   */
  editorHeight?: { min?: number; max?: number; dragMax?: number }
  /**
   * Figma's Input/Rich-text: pasted formatting is kept, the text is laid out
   * in blocks (headings, paragraphs, lists) that can be dragged into a new
   * order, and there's no 500px cap. See rich-text.figma.ts.
   */
  richText?: boolean
  /** Toolbar buttons in place of the two lists, as in the Signatures dialog. Rich text only. */
  tools?: ReadonlyArray<ToolbarTool>
  /**
   * Cleans the HTML the field is given, which someone else may have saved. By
   * default text and formatting stay (lib/safe-html.ts), and pictures don't.
   */
  cleanHtml?: (html: string) => string
  /** The tallest the whole field gets, in px, in place of the modal's 200. */
  maxHeight?: number
  'aria-invalid'?: boolean | 'true' | 'false'
}

// All values from textarea.figma.ts (Figma 946:25327).
// Empty fields hover (ease in); focus turns the field blue (ease out). Error
// and disabled are fixed.
const FOCUS =
  'has-[:focus]:bg-bg-input-focus! has-[:focus]:border-border-input-focus! has-[:focus]:ease-figma-out!'
const FIELD_STATES = {
  empty: `bg-bg-input-placeholder border-border-input-placeholder hover:bg-bg-input-hover hover:border-border-input-hover hover:ease-figma-in ${FOCUS}`,
  filled: `bg-bg-input-filled border-border-input-filled ${FOCUS}`,
  error: 'bg-bg-input-error border-border-input-error',
  disabled: 'pointer-events-none bg-bg-input-disabled border-border-input-disabled',
  // Pinned looks, for the docs' state grid.
  hover: 'bg-bg-input-hover border-border-input-hover',
  focus: 'bg-bg-input-focus border-border-input-focus',
} as const

const TEXT_STATES = {
  empty: 'text-text-input-filled focus:text-text-input-focus',
  filled: 'text-text-input-filled focus:text-text-input-focus',
  error: 'text-text-input-error',
  disabled: 'text-text-input-disabled',
  hover: 'text-text-input-filled',
  focus: 'text-text-input-focus',
} as const

// The same, for the plain text area's own placeholder.
const TEXTAREA_PLACEHOLDER = {
  empty:
    'placeholder:text-text-input-placeholder group-hover/textarea:placeholder:text-text-input-hover focus:placeholder:text-text-input-placeholder',
  filled: 'placeholder:text-text-input-placeholder',
  error: 'placeholder:text-text-input-placeholder',
  disabled: 'placeholder:text-text-input-disabled',
  hover: 'placeholder:text-text-input-hover',
  focus: 'placeholder:text-text-input-placeholder',
} as const

const PLACEHOLDER_STATES = {
  empty:
    'text-text-input-placeholder group-hover/textarea:text-text-input-hover group-has-[:focus]/textarea:text-text-input-placeholder',
  filled: 'text-text-input-placeholder',
  error: 'text-text-input-placeholder',
  disabled: 'text-text-input-disabled',
  hover: 'text-text-input-hover',
  focus: 'text-text-input-placeholder',
} as const

// Figma's Text box: 4px above the text's cap height and 12px below it (25px
// for one line). A 19.5px line puts the cap 5px below its top, so -1px above
// and 6.5px below make the same 25px.
const TEXT_BOX =
  '-mt-[1px] pb-[6.5px] text-body-s leading-[19.5px] max-md:pointer-coarse:text-[1rem]'

// Not in Figma (the user's call, 21 Dec): inside a modal the field stops at
// 200px, growing or dragged, so it can't push the modal off the screen. Figma
// draws the modal's field at its 80px minimum, under the component's 500px cap.
const MODAL_MAX_HEIGHT = 200

// Not in Figma: keyboard focus draws the selection controls' 1px blue ring.
const TOOLBAR_FOCUS =
  'outline-none focus-visible:outline-solid focus-visible:outline-1 focus-visible:outline-bg-selection-controls-selected'

const COMMANDS: Record<TextFormat, string> = {
  bold: 'bold',
  italic: 'italic',
  underline: 'underline',
  bulletList: 'insertUnorderedList',
  numberedList: 'insertOrderedList',
}

/** Which formats apply where the cursor is. */
function activeFormats(): Partial<Record<TextFormat, boolean>> {
  return Object.fromEntries(
    TEXTAREA_TOOLBAR.items.map(({ format }) => [
      format,
      document.queryCommandState(COMMANDS[format]),
    ]),
  )
}

/** The text an editor shows, ignoring tags and the stray <br> an emptied editor keeps. */
const isBlank = (html: string) =>
  !/<(li|img)\b/i.test(html) && !html.replace(/<[^>]*>|&nbsp;/g, '').trim()

// Rich text (rich-text.figma.ts): blocks 8px in, in text/input/focus.
// Paragraphs and lists are Body M (13.8/21): the cap sits 5.5px into the
// line, so Figma's 8px above and 16px below are 2.5px and 10.5px here.
// Headings are Body xL Medium (15.9/24): Figma centres the cap in a 20px box
// 8px down (16px after another block); Inter's cap sits 5.9px into the line,
// so 6.3px (14.3px) above and 5.7px below. The empty text box is Figma's 25px.
// An editor with no block yet (empty, or just a <br>) puts the cursor on the
// first paragraph's line: 8px in and 2.5px lower, 2.5px less below.
const BLOCKS =
  'min-h-[25px] pt-[4px] pb-[12px] text-body-m leading-21 max-md:pointer-coarse:text-[1rem] ' +
  '[&:not(:has(>:not(br)))]:px-[8px] [&:not(:has(>:not(br)))]:pt-[6.5px] [&:not(:has(>:not(br)))]:pb-[9.5px] ' +
  '[&>*]:px-[8px] [&>*]:pt-[2.5px] [&>*]:pb-[10.5px] ' +
  '[&>:is(h1,h2,h3,h4,h5,h6)]:pt-[14.3px] [&>:is(h1,h2,h3,h4,h5,h6)]:pb-[5.7px] [&>:is(h1,h2,h3,h4,h5,h6):first-child]:pt-[6.3px] ' +
  '[&>:is(h1,h2,h3,h4,h5,h6)]:text-body-xl [&>:is(h1,h2,h3,h4,h5,h6)]:leading-24 [&>:is(h1,h2,h3,h4,h5,h6)]:font-medium ' +
  '[&>:is(ol,ul)]:pl-[28px] ' +
  // Not in Figma: pasted links, underlined in text/blue-accent.
  '[&_a]:text-text-blue-accent [&_a]:underline'

// Not in Figma: its empty rich text puts the placeholder flush in the text
// box, 8px up and left of where typing starts, so the cursor sat away from it.
// Here the placeholder sits on the first paragraph's line, where the cursor
// is: 8px in, still Body/S (13/19.5), on the Body M (13.8/21) baseline.
const RICH_PLACEHOLDER =
  'px-[8px] pt-[7.54px] text-body-s leading-[19.5px] max-md:pointer-coarse:pt-[7px] max-md:pointer-coarse:text-[1rem]'

/** The top-level block (a child of the editor) that holds this node. */
function blockOf(editor: HTMLElement, node: Node | null): HTMLElement | null {
  let el: Node | null = node
  while (el && el.parentNode !== editor) el = el.parentNode
  return el instanceof HTMLElement ? el : null
}

/**
 * The text area field. Figma: .Subcomponents/Input/Text-area.
 *
 * It grows with its text from 80px to 500px (200px in a modal), then scrolls
 * with Figma's scrollbar; the corner handle drags it taller or shorter. With the toolbar
 * on it's a rich-text editor (the toolbar and ⌘B, ⌘I, ⌘U format the text).
 */
const TextareaField = forwardRef<HTMLTextAreaElement, TextareaFieldProps>(function TextareaField(
  {
    state,
    showToolbar = true,
    onValueChange,
    action,
    richText = false,
    tools,
    cleanHtml = safeHtml,
    maxHeight,
    editorHeight,
    disabled,
    readOnly,
    rows = 2,
    className = '',
    value,
    defaultValue,
    onChange,
    onBlur,
    placeholder,
    id,
    ...props
  },
  ref,
) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const editorRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => textareaRef.current as HTMLTextAreaElement)
  const rich = showToolbar || richText
  // Rich text has no cap of its own on a page, but takes the modal's too.
  const inModal = useInModal()
  const capInModal = inModal && maxHeight === undefined
  // Uncontrolled fields track their own text, so only an empty field hovers.
  const [ownText, setOwnText] = useState(String(defaultValue ?? ''))
  const text = value !== undefined ? String(value) : ownText
  const empty = rich ? isBlank(text) : text === ''
  const [formats, setFormats] = useState<Partial<Record<TextFormat, boolean>>>({})
  // Set by dragging the corner handle; null while the field hugs its text.
  const [height, setHeight] = useState<number | null>(null)
  const drag = useRef({ startY: 0, startHeight: 0, height: 0, min: 0, max: Infinity })
  const isError =
    state === 'error' || props['aria-invalid'] === true || props['aria-invalid'] === 'true'
  const locked = disabled || readOnly

  // The editor's HTML is written once on mount; React never re-renders it, or
  // the cursor would jump. A value set from outside (a reset, a template) is
  // written in here; one that only echoes what was typed is already there.
  // Either may be HTML saved by someone else, so it is cleaned first.
  const [startHtml] = useState(() => String(value ?? defaultValue ?? ''))
  const initialHtml = useSafeHtml(startHtml, cleanHtml)
  useEffect(() => {
    const editor = editorRef.current
    if (!editor || value === undefined || String(value) === editor.innerHTML) return
    // An empty rich-text editor keeps an empty paragraph to type into.
    if (isBlank(String(value)) && isBlank(editor.innerHTML)) return
    const html = cleanHtml(String(value))
    if (html !== editor.innerHTML) editor.innerHTML = html
  }, [value, cleanHtml])

  // The toolbar shows the formats at the cursor, as the cursor moves.
  useEffect(() => {
    if (!rich) return
    function update() {
      const editor = editorRef.current
      const anchor = document.getSelection()?.anchorNode
      if (editor && anchor && editor.contains(anchor)) setFormats(activeFormats())
    }
    document.addEventListener('selectionchange', update)
    return () => document.removeEventListener('selectionchange', update)
  }, [rich])

  function changed(raw: string) {
    // An emptied rich-text editor reports '' rather than its empty paragraph.
    const next = richText && isBlank(raw) ? '' : raw
    if (value === undefined) setOwnText(next)
    onValueChange?.(next)
  }

  // Rich text: the drag grip follows the block under the pointer.
  const [grip, setGrip] = useState<number | null>(null)
  const dragging = useRef<HTMLElement | null>(null)

  function placeGrip(block: HTMLElement | null) {
    const field = fieldRef.current
    if (!field || !block) return setGrip(null)
    // From the field's padding edge (inside its 1px border).
    setGrip(Math.round(block.getBoundingClientRect().top - field.getBoundingClientRect().top - 1))
  }

  function onEditorPointerMove(event: PointerEvent<HTMLDivElement>) {
    const editor = editorRef.current
    if (!richText || locked || !editor || dragging.current) return
    placeGrip(blockOf(editor, event.target as Node))
  }

  function onGripDown(event: PointerEvent<HTMLButtonElement>) {
    const editor = editorRef.current
    if (!editor || grip === null) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const field = fieldRef.current!.getBoundingClientRect()
    dragging.current =
      ([...editor.children].find(
        (b) => Math.round(b.getBoundingClientRect().top - field.top - 1) === grip,
      ) as HTMLElement | undefined) ?? null
  }

  // The block moves past a neighbour once the pointer crosses its middle.
  function onGripMove(event: PointerEvent<HTMLButtonElement>) {
    const block = dragging.current
    const editor = editorRef.current
    if (!block || !editor) return
    const mid = (el: Element) => {
      const r = el.getBoundingClientRect()
      return r.top + r.height / 2
    }
    const prev = block.previousElementSibling
    const next = block.nextElementSibling
    if (prev && event.clientY < mid(prev)) editor.insertBefore(block, prev)
    else if (next && event.clientY > mid(next)) editor.insertBefore(next, block)
    else return
    placeGrip(block)
  }

  function onGripUp() {
    if (!dragging.current) return
    dragging.current = null
    changed(editorRef.current?.innerHTML ?? '')
  }

  // Alt+Shift+↑/↓ moves the block at the cursor (the grip, from the keyboard).
  function onEditorKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const editor = editorRef.current
    if (!richText || !editor || !event.altKey || !event.shiftKey) return
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    const selection = document.getSelection()
    const block = blockOf(editor, selection?.anchorNode ?? null)
    if (!selection || !block) return
    const sibling =
      event.key === 'ArrowUp' ? block.previousElementSibling : block.nextElementSibling
    event.preventDefault()
    if (!sibling) return
    const { anchorNode, anchorOffset } = selection
    editor.insertBefore(block, event.key === 'ArrowUp' ? sibling : sibling.nextSibling)
    if (anchorNode) selection.collapse(anchorNode, anchorOffset)
    changed(editor.innerHTML)
  }

  // Rich text types into paragraphs: Enter makes a new one, and text typed
  // straight into the editor becomes one on the first keystroke.
  function onEditorFocus() {
    if (richText && !locked) document.execCommand('defaultParagraphSeparator', false, 'p')
  }

  function onEditorInput(editor: HTMLDivElement) {
    if (
      richText &&
      typeof document.execCommand === 'function' &&
      [...editor.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent)
    )
      document.execCommand('formatBlock', false, 'p')
    changed(editor.innerHTML)
  }

  function format(name: TextFormat) {
    const editor = editorRef.current
    if (!editor || locked) return
    if (!editor.contains(document.activeElement)) editor.focus()
    document.execCommand(COMMANDS[name], false)
    setFormats(activeFormats())
    changed(editor.innerHTML)
  }

  // Pasted text comes in plain, so styles and markup from elsewhere don't.
  // Rich text keeps the formatting it was copied with (paste-html.ts): its
  // paragraphs and lines, headings, lists, bold, italic, underline,
  // strikethrough and links, but not its fonts, sizes or colours.
  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault()
    const html = richText ? event.clipboardData.getData('text/html') : ''
    const text = event.clipboardData.getData('text/plain')
    if (html) document.execCommand('insertHTML', false, pasteHtml(html, text))
    else if (richText && /\n/.test(text)) document.execCommand('insertHTML', false, pasteText(text))
    else document.execCommand('insertText', false, text)
    if (richText) changed(editorRef.current?.innerHTML ?? '')
  }

  function onHandleDown(event: PointerEvent<HTMLSpanElement>) {
    const field = fieldRef.current
    if (!field) return
    event.preventDefault()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const startHeight = field.getBoundingClientRect().height
    // `editorHeight` limits the text, so the field's limits are those plus its
    // toolbar and padding. Past them the text spilled out of the field.
    const text = editorRef.current?.getBoundingClientRect().height ?? 0
    const around = startHeight - text
    const dragMax = editorHeight?.dragMax ?? editorHeight?.max
    drag.current = {
      startY: event.clientY,
      startHeight,
      height: 0,
      min: editorHeight?.min ? Math.ceil(around + editorHeight.min) : TEXTAREA_LAYOUT.minHeight,
      max: dragMax ? Math.floor(around + dragMax) : Infinity,
    }
  }

  // While dragging, the height is written straight to the field, so a pointer
  // move doesn't re-render it; the drag's end puts it in state.
  function onHandleMove(event: PointerEvent<HTMLSpanElement>) {
    const field = fieldRef.current
    if (!field || !event.currentTarget.hasPointerCapture?.(event.pointerId)) return
    const next = Math.min(
      maxHeight ?? (capInModal ? MODAL_MAX_HEIGHT : Infinity),
      drag.current.max,
      Math.max(
        drag.current.min,
        Math.round(drag.current.startHeight + event.clientY - drag.current.startY),
      ),
    )
    drag.current.height = next
    field.style.height = `${next}px`
    field.style.maxHeight = maxHeight ? `${maxHeight}px` : 'none'
  }

  function onHandleUp() {
    if (drag.current.height) setHeight(drag.current.height)
    drag.current.height = 0
  }

  // Double-clicking the handle goes back to the field's own height. It also
  // clears a height written during a drag that never reached state.
  function resetHeight() {
    const field = fieldRef.current
    if (field) {
      field.style.height = ''
      field.style.maxHeight = maxHeight ? `${maxHeight}px` : ''
    }
    drag.current.height = 0
    setHeight(null)
  }

  const look =
    disabled || state === 'disabled'
      ? 'disabled'
      : isError
        ? 'error'
        : state === 'hover'
          ? 'hover'
          : state === 'focus' || state === 'selected'
            ? 'focus'
            : state === 'filled' || (!state && !empty)
              ? 'filled'
              : 'empty'
  // Selected: Figma's Text box takes the highlight; real selections do too.
  const textBox = `${richText ? BLOCKS : TEXT_BOX} ${state === 'selected' ? 'bg-bg-input-highlighted' : 'bg-transparent'} selection:bg-bg-input-highlighted ${richText ? (look === 'disabled' ? TEXT_STATES.disabled : 'text-text-input-focus') : TEXT_STATES[look]}`
  // A dragged height replaces the 500px cap (in a modal it stays under 200px);
  // double-clicking the handle undoes it.
  const sized: CSSProperties | undefined = height
    ? { height, maxHeight: maxHeight ?? 'none' }
    : maxHeight
      ? { maxHeight }
      : undefined

  return (
    <div
      ref={fieldRef}
      style={sized}
      onPointerLeave={() => (dragging.current ? null : setGrip(null))}
      // `isolate` keeps the handle, scrollbar and grip under a list opened over the field.
      className={`group/textarea relative isolate flex ${capInModal ? 'max-h-[200px]' : richText ? '' : 'max-h-[500px]'} min-h-[80px] w-full flex-col gap-[12px] rounded-sm-8 border p-[11px] transition-colors duration-100 ease-figma-out ${FIELD_STATES[look]} ${className}`}
    >
      {rich ? (
        // The toolbar's row: the formatting buttons, and the action at its end
        // (Figma: 10px from the top and right, so -2px into the 12px padding).
        // In a narrow field the action wraps under the buttons instead of
        // covering them (not in Figma).
        <div className="flex flex-wrap items-center justify-between gap-x-[8px] gap-y-[6px]">
          <div role="group" aria-label="Formatting" className="flex h-[20px] items-center">
            {(tools ? TEXTAREA_TOOLBAR.items.slice(0, 3) : TEXTAREA_TOOLBAR.items).map(
              ({ format: name, label, icon }) => {
                const pressed = !!formats[name]
                return (
                  <button
                    key={name}
                    type="button"
                    aria-label={label}
                    aria-pressed={pressed}
                    // Figma keeps the icons at rest in a disabled field, so the
                    // buttons aren't `disabled` (that greys them); they leave the tab order.
                    aria-disabled={locked || undefined}
                    tabIndex={locked ? -1 : undefined}
                    // Keeps the cursor and selection in the text.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => format(name)}
                    className={`inline-flex size-[20px] items-center justify-center p-[4px] ${pressed ? 'text-text-input-icon-hover' : 'text-text-input-icon-rest hover:text-text-input-icon-hover'} ${TOOLBAR_FOCUS}`}
                  >
                    <MaskIcon src={`/dashboard/icons/${icon}.svg`} size={12} />
                  </button>
                )
              },
            )}
            {tools?.map((tool) => (
              <button
                key={tool.label}
                type="button"
                aria-label={tool.label}
                aria-disabled={locked || undefined}
                tabIndex={locked ? -1 : undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) =>
                  !locked &&
                  editorRef.current &&
                  tool.onClick(editorRef.current, event.currentTarget)
                }
                className={`inline-flex size-[20px] items-center justify-center p-[4px] text-text-input-icon-rest hover:text-text-input-icon-hover ${TOOLBAR_FOCUS}`}
              >
                <MaskIcon src={`/dashboard/icons/${tool.icon}.svg`} size={12} />
              </button>
            ))}
          </div>
          {action ? (
            <span data-textarea-action className="-my-[2px] -mr-[2px] ml-auto inline-flex">
              {action}
            </span>
          ) : null}
        </div>
      ) : null}
      {action && !rich ? (
        // Without the toolbar the action gets a row of its own, so the text
        // starts below it (not in Figma). -mb pulls the text up into the 12px
        // column gap: 8px from the button to the capitals.
        <span data-textarea-action className="-mx-[2px] -mt-[2px] -mb-[8px] flex justify-end">
          {action}
        </span>
      ) : null}
      {rich ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          {empty && placeholder ? (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 ${richText ? RICH_PLACEHOLDER : TEXT_BOX} ${PLACEHOLDER_STATES[look]}`}
            >
              {placeholder}
            </span>
          ) : null}
          <div
            ref={editorRef}
            id={id}
            role="textbox"
            aria-multiline="true"
            aria-placeholder={placeholder}
            aria-label={props['aria-label']}
            aria-labelledby={props['aria-labelledby']}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-required={props['aria-required']}
            aria-disabled={disabled || undefined}
            aria-readonly={readOnly || undefined}
            contentEditable={!locked}
            suppressContentEditableWarning
            tabIndex={disabled ? -1 : 0}
            onInput={(event) => onEditorInput(event.currentTarget)}
            onBlur={onBlur as unknown as FocusEventHandler<HTMLDivElement>}
            onFocus={onEditorFocus}
            onPaste={onPaste}
            onPointerMove={onEditorPointerMove}
            onKeyDown={onEditorKeyDown}
            dangerouslySetInnerHTML={initialHtml}
            style={
              // In a dragged field the text fills it, whatever its own limits.
              editorHeight && height === null
                ? { minHeight: editorHeight.min, maxHeight: editorHeight.max }
                : undefined
            }
            // Preflight strips list markers, so the editor puts them back.
            className={`min-h-0 w-full flex-1 overflow-y-auto break-words whitespace-pre-wrap outline-none [&_ol]:list-decimal [&_ol]:pl-[20px] [&_ul]:list-disc [&_ul]:pl-[20px] ${HIDE_NATIVE} ${textBox}`}
          />
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          disabled={disabled}
          readOnly={readOnly}
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder}
          onBlur={onBlur}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
            changed(event.target.value)
            onChange?.(event)
          }}
          // It grows with its text (field-sizing) and fills the field.
          className={`min-h-0 w-full flex-1 resize-none overflow-y-auto outline-none [field-sizing:content] ${HIDE_NATIVE} ${textBox} ${TEXTAREA_PLACEHOLDER[look]}`}
          {...props}
        />
      )}
      {rich ? <Scrollbar target={editorRef} /> : <Scrollbar target={textareaRef} />}
      {richText && !locked && grip !== null ? (
        // Figma: a 24px light IconButton, 11px left of the block, level with
        // its top. Pointer only; the keyboard uses Alt+Shift+↑/↓.
        <IconButton
          aria-label="Drag to move"
          aria-hidden="true"
          tabIndex={-1}
          variant="light"
          size="sm"
          data-block-grip=""
          icon={<MaskIcon src="/dashboard/icons/grip-vertical-solid.svg" size={14} />}
          onPointerDown={onGripDown}
          onPointerMove={onGripMove}
          onPointerUp={onGripUp}
          onPointerCancel={onGripUp}
          style={{ top: grip }}
          className="absolute! left-0 z-10 cursor-grab touch-none active:cursor-grabbing"
        />
      ) : null}
      {locked ? null : (
        // Not in Figma: drag the corner to make the field taller or shorter.
        <span
          aria-hidden="true"
          data-resize-handle=""
          title="Drag to resize"
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
          onDoubleClick={resetHeight}
          // An invisible 24px hit area round the 14px corner (WCAG's minimum target).
          className="absolute right-0 bottom-0 z-20 flex size-[14px] cursor-ns-resize touch-none items-end justify-end p-[3px] text-text-light after:absolute after:-inset-[5px] hover:text-text-secondary"
        >
          <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
            <path
              d="M7 1 1 7M7 4.5 4.5 7"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </span>
      )}
    </div>
  )
})

export { TextareaField }
export type { TextareaFieldProps, TextareaFieldState, TextFormat, ToolbarTool }
