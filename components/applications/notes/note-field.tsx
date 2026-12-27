'use client'

import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from 'react'

import { Floating, clampLeft, type AnchorRect } from '@/components/jobs/floating'
import { PersonAvatar } from '@/components/jobs/person-avatar'
import { LabelWrapper, ListItemDefault } from '@/components/ui'
import { FloatingInput, FloatingInputSection } from '@/components/ui/floating-input'
import { TextareaField } from '@/components/ui/textarea'
import { mentionName, mentionParts, mentionQuery } from '@/lib/applications/note-text'

import type { Mention } from '@/lib/applications/pipeline'
import type { PersonColour } from '@/lib/jobs/types'

/** Someone who can be mentioned. */
interface Teammate {
  id: string
  name: string
  colour: PersonColour
  avatarUrl?: string
  /** After the name in the list: "Hiring manager". */
  role?: string
}

interface NoteFieldProps {
  label: string
  value: string
  mentions: ReadonlyArray<Mention>
  /** Empty where the server doesn't keep mentions: then an @ is only text. */
  team: ReadonlyArray<Teammate>
  failed: boolean
  autoFocus?: boolean
  onChange: (value: string, mentions: Mention[]) => void
  /** ⌘/Ctrl + Enter. */
  onSubmit: () => void
}

/** Where a character of the drawn text is on the screen. */
function placeOf(root: HTMLElement, offset: number): AnchorRect {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let left = offset
  let node = walker.nextNode()
  while (node && left > (node.textContent?.length ?? 0)) {
    left -= node.textContent?.length ?? 0
    node = walker.nextNode()
  }
  const range = document.createRange()
  if (node) range.setStart(node, left)
  const box =
    node && typeof range.getBoundingClientRect === 'function'
      ? range.getBoundingClientRect()
      : root.getBoundingClientRect()
  return { top: box.top, left: box.left, right: box.left, bottom: box.bottom }
}

const MAX_ROWS = 6

/**
 * The note's text area with its mentions in blue (Figma 12472:132565). A text
 * area can't colour its text, so its own is see-through and the same text is
 * drawn over it, line for line.
 */
function NoteField({
  label,
  value,
  mentions,
  team,
  failed,
  autoFocus = false,
  onChange,
  onSubmit,
}: NoteFieldProps): ReactElement {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const drawn = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState<{ from: number; query: string; at: AnchorRect } | null>(null)
  const [active, setActive] = useState(0)
  // Where the caret goes once a picked name is in the text.
  const caret = useRef<number | null>(null)

  useEffect(() => {
    const element = field.current
    if (!autoFocus || !element) return
    element.focus({ preventScroll: true })
    element.setSelectionRange(element.value.length, element.value.length)
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const query = menu?.query.toLowerCase() ?? ''
  const shown = menu
    ? team
        .filter((person) =>
          person.name
            .toLowerCase()
            .split(/\s+/)
            .some((part) => part.startsWith(query)),
        )
        .slice(0, MAX_ROWS)
    : []
  const open = menu !== null && shown.length > 0
  const current = shown[Math.min(active, shown.length - 1)]

  /** Opens, narrows or closes the list as the caret moves. */
  function look(): void {
    const element = field.current
    if (!element || !drawn.current || team.length === 0) return
    const found =
      element.selectionStart === element.selectionEnd
        ? mentionQuery(element.value, element.selectionStart)
        : null
    if (!found) {
      setMenu(null)
      return
    }
    if (found.from !== menu?.from || found.query !== menu.query) setActive(0)
    setMenu({
      ...found,
      // The list stays where the @ is while the name is typed.
      at: menu?.from === found.from ? menu.at : placeOf(drawn.current, found.from),
    })
  }

  // After each change too: text from a phone's keyboard, dictation or a paste
  // comes without the key presses `onSelect` waits for.
  const changed = useEffectEvent(() => {
    if (caret.current !== null) field.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
    if (document.activeElement === field.current) look()
  })
  useEffect(() => changed(), [value])

  function pick(person: Teammate): void {
    const element = field.current
    if (!menu || !element) return
    const name = mentionName(
      person.name,
      team.map((item) => item.name),
    )
    const before = value.slice(0, menu.from)
    const after = value.slice(menu.from + 1 + menu.query.length)
    const gap = after.startsWith(' ') ? '' : ' '
    caret.current = before.length + 1 + name.length + 1
    setMenu(null)
    onChange(`${before}@${name}${gap}${after}`, [
      ...mentions.filter((item) => item.userId !== person.id),
      { userId: person.id, name },
    ])
    element.focus({ preventScroll: true })
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      onSubmit()
      return
    }
    if (!open) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((active + step + shown.length) % shown.length)
    } else if ((event.key === 'Enter' || event.key === 'Tab') && current) {
      event.preventDefault()
      pick(current)
    }
  }

  return (
    <div data-note-field="" className="flex flex-col gap-[6px]">
      <LabelWrapper label={label} htmlFor={id} />
      <div className="relative">
        <TextareaField
          ref={field}
          id={id}
          showToolbar={false}
          placeholder={
            team.length > 0 ? 'Use @ to mention a teammate.' : 'Add context for your team'
          }
          aria-invalid={failed || undefined}
          aria-autocomplete={team.length > 0 ? 'list' : undefined}
          aria-controls={open ? `${id}-team` : undefined}
          aria-activedescendant={open && current ? `${id}-${current.id}` : undefined}
          className="[&_textarea]:text-transparent! [&_textarea]:caret-text-input-focus"
          value={value}
          onChange={(event) => onChange(event.target.value, [...mentions])}
          onSelect={look}
          onKeyDown={onKeyDown}
          onScroll={(event) => {
            if (drawn.current) drawn.current.scrollTop = event.currentTarget.scrollTop
          }}
        />
        <div
          ref={drawn}
          aria-hidden="true"
          data-note-text=""
          // The text area's own box: a 1px border and 11px, then its text's -1px.
          className="pointer-events-none absolute inset-[12px] -mt-[1px] overflow-hidden text-body-s leading-[19.5px] break-words whitespace-pre-wrap text-text-input-focus max-md:pointer-coarse:text-[1rem]"
        >
          <NoteText body={value} mentions={mentions} />
          {/* A last empty line is only drawn with something on it. */}
          {'\u200b'}
        </div>
      </div>
      {open && menu ? (
        <Floating
          anchor={menu.at}
          place={(size) => {
            const below = menu.at.bottom + 4
            return {
              top:
                below + size.height > window.innerHeight - 8
                  ? Math.max(8, menu.at.top - 4 - size.height)
                  : below,
              left: clampLeft(menu.at.left, size.width),
            }
          }}
          focusFirstItem={false}
          inside={[field]}
          onClose={() => setMenu(null)}
          returnFocus={() => field.current}
        >
          <FloatingInput
            width={243}
            listProps={{ id: `${id}-team`, 'aria-label': 'Mention a teammate' }}
            // The caret stays in the note while a name is clicked.
            onMouseDown={(event) => event.preventDefault()}
          >
            <FloatingInputSection>
              {shown.map((person) => (
                <ListItemDefault
                  key={person.id}
                  id={`${id}-${person.id}`}
                  state={person.id === current?.id ? 'hover' : undefined}
                  selected={person.id === current?.id}
                  mainText={
                    person.role ? `${person.name.split(/\s+/)[0]} · ${person.role}` : person.name
                  }
                  icon={<PersonAvatar person={person} size={16} />}
                  onClick={() => pick(person)}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </div>
  )
}

/** A note's text, its mentions on Figma's light blue. */
function NoteText({
  body,
  mentions,
}: {
  body: string
  mentions: ReadonlyArray<Mention>
}): ReactElement {
  return (
    <>
      {mentionParts(body, mentions).map((part, index) =>
        part.mention ? (
          <span
            key={index}
            data-mention={part.mention.userId}
            className="rounded-[2px] bg-bg-transparent-blue-accent-light box-decoration-clone py-[1px] text-text-blue-accent"
          >
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </>
  )
}

export { NoteField, NoteText }
export type { Teammate }
