'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'

import { FieldBox, FieldGhost, fieldText } from '@/components/contracts/field-box'
import { FIELD, keepOnPage, newField } from '@/lib/contracts/fields'

import type { ContractField, FieldKind, FieldParty } from '@/lib/contracts/contract'

/** How far the pointer goes before a press is a drag. */
const DRAG_FROM = 4
const NUDGE: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** Where on the document a point of the window is: the last part that starts above it. */
function placeOnPage(
  page: HTMLElement,
  left: number,
  top: number,
): Pick<ContractField, 'part' | 'x' | 'y'> {
  const parts = [...page.querySelectorAll<HTMLElement>('[data-part]')]
  const above = parts.filter((part) => part.getBoundingClientRect().top <= top)
  const part = above.at(-1) ?? parts[0]
  if (!part) return { part: 0, x: 0, y: 0 }
  return {
    part: Number(part.dataset.part),
    x: Math.round(left - page.getBoundingClientRect().left),
    // Over the first part there's only the page's margin.
    y: Math.round(top - part.getBoundingClientRect().top),
  }
}

function isOver(page: HTMLElement, x: number, y: number): boolean {
  const box = page.getBoundingClientRect()
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
}

/** Follows one press to its end; `end` is told whether it was let go, not taken away. */
function followPointer(
  event: ReactPointerEvent<HTMLElement>,
  move: (event: PointerEvent) => void,
  end: (event: PointerEvent, dropped: boolean) => void,
): () => void {
  const { pointerId } = event
  const listeners = new AbortController()
  const only = (run: (event: PointerEvent) => void) => (next: PointerEvent) => {
    if (next.pointerId === pointerId) run(next)
  }
  const { signal } = listeners
  window.addEventListener('pointermove', only(move), { signal })
  window.addEventListener(
    'pointerup',
    only((next) => {
      listeners.abort()
      end(next, true)
    }),
    { signal },
  )
  window.addEventListener(
    'pointercancel',
    only((next) => {
      listeners.abort()
      end(next, false)
    }),
    { signal },
  )
  return () => listeners.abort()
}

interface FieldEditing {
  /** Draws a field in the document. */
  renderField: (field: ContractField) => ReactNode
  /** For a row of the panel: press and drag it to the page, or just press it. */
  pickUp: (event: ReactPointerEvent<HTMLElement>, party: FieldParty, kind: FieldKind) => void
  /** Puts one in the middle of what is on screen. */
  add: (party: FieldParty, kind: FieldKind) => void
  letGo: () => void
  /** The field on its way from the panel. */
  ghost: ReactElement | null
}

/**
 * Putting fields on the document and moving them (Figma 11311:256300). A field
 * is moved by its tab or its box, and follows the pointer one to one; nothing
 * is saved until it's let go. Not in Figma: the arrow keys move the chosen one,
 * by 1px or with Shift by 10, and Delete takes it off.
 */
function useFieldEditing({
  page,
  fields,
  names,
  company,
  highlighted,
  onChange,
}: {
  page: RefObject<HTMLDivElement | null>
  fields: ReadonlyArray<ContractField>
  names: Record<FieldParty, string>
  company: string
  highlighted: boolean
  /** `key` joins a run of small steps into one, for Undo. */
  onChange: (fields: ContractField[], key?: string) => void
}): FieldEditing {
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [held, setHeld] = useState<{ field: ContractField; x: number; y: number } | null>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  const letGo = useCallback(() => setChosenId(null), [])

  const save = (field: ContractField, key?: string): void =>
    onChange(
      fields.map((item) => (item.id === field.id ? keepOnPage(field) : item)),
      key,
    )
  function put(field: ContractField): void {
    onChange([...fields, field])
    setChosenId(field.id)
  }

  function drag(event: ReactPointerEvent<HTMLElement>, field: ContractField): void {
    if (event.button !== 0) return
    const box = event.currentTarget.closest<HTMLElement>('[data-field]')
    if (!box) return
    setChosenId(field.id)
    const start = box.getBoundingClientRect()
    const grab = { x: event.clientX - start.left, y: event.clientY - start.top }
    const from = { x: event.clientX, y: event.clientY }
    let moved = false
    let shift = { x: 0, y: 0 }
    stop.current = followPointer(
      event,
      (next) => {
        if (!moved && Math.hypot(next.clientX - from.x, next.clientY - from.y) < DRAG_FROM) return
        moved = true
        // Measured each time, so it stays in the hand while the page scrolls.
        const now = box.getBoundingClientRect()
        shift = {
          x: next.clientX - grab.x - (now.left - shift.x),
          y: next.clientY - grab.y - (now.top - shift.y),
        }
        box.style.transform = `translate(${shift.x}px, ${shift.y}px)`
      },
      (_next, dropped) => {
        const now = box.getBoundingClientRect()
        box.style.transform = ''
        if (moved && dropped && page.current)
          save({ ...field, ...placeOnPage(page.current, now.left, now.top) })
      },
    )
  }

  function resize(event: ReactPointerEvent<HTMLElement>, field: ContractField): void {
    if (event.button !== 0) return
    const box = event.currentTarget.closest<HTMLElement>('[data-field]')
    if (!box) return
    setChosenId(field.id)
    const from = { x: event.clientX, y: event.clientY }
    const sized = (next: PointerEvent): ContractField => {
      const width = field.width + next.clientX - from.x
      const height = field.height + next.clientY - from.y
      // A checkbox stays square.
      const side = Math.max(width, height)
      return keepOnPage({
        ...field,
        width: field.kind === 'checkbox' ? side : width,
        height: field.kind === 'checkbox' ? side : height,
      })
    }
    stop.current = followPointer(
      event,
      (next) => {
        const { width, height } = sized(next)
        box.style.width = `${width}px`
        box.style.height = `${height}px`
      },
      (next, dropped) => {
        box.style.width = `${field.width}px`
        box.style.height = `${field.height}px`
        if (dropped) save(sized(next))
      },
    )
  }

  function press(event: KeyboardEvent<HTMLElement>, field: ContractField): void {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      onChange(fields.filter((item) => item.id !== field.id))
      return
    }
    if (event.key === 'Escape') {
      letGo()
      return
    }
    const step = NUDGE[event.key]
    if (!step) return
    event.preventDefault()
    const by = event.shiftKey ? 10 : 1
    save({ ...field, x: field.x + step[0] * by, y: field.y + step[1] * by }, `move-${field.id}`)
  }

  function add(party: FieldParty, kind: FieldKind): void {
    if (!page.current) return
    const box = page.current.getBoundingClientRect()
    const { width, height } = FIELD[kind]
    const top = Math.max(box.top + 40, Math.min(window.innerHeight / 2, box.bottom - 60))
    const at = placeOnPage(page.current, box.left + (box.width - width) / 2, top - height / 2)
    put(newField(party, kind, at, crypto.randomUUID()))
  }

  function pickUp(event: ReactPointerEvent<HTMLElement>, party: FieldParty, kind: FieldKind): void {
    if (event.button !== 0) return
    const from = { x: event.clientX, y: event.clientY }
    const field = newField(party, kind, { part: 0, x: 0, y: 0 }, crypto.randomUUID())
    let moved = false
    const corner = (next: PointerEvent) => ({
      x: next.clientX - Math.min(field.width / 2, 20),
      y: next.clientY - field.height / 2,
    })
    stop.current = followPointer(
      event,
      (next) => {
        if (!moved) {
          if (Math.hypot(next.clientX - from.x, next.clientY - from.y) < DRAG_FROM) return
          moved = true
          setHeld({ field, ...corner(next) })
          return
        }
        const { x, y } = corner(next)
        if (ghostRef.current) ghostRef.current.style.transform = `translate(${x}px, ${y}px)`
      },
      (next, dropped) => {
        setHeld(null)
        const target = page.current
        if (!moved || !dropped || !target || !isOver(target, next.clientX, next.clientY)) return
        const { x, y } = corner(next)
        put(keepOnPage({ ...field, ...placeOnPage(target, x, y) }))
      },
    )
  }

  return {
    letGo,
    add,
    pickUp,
    renderField: (field) => (
      <FieldBox
        key={field.id}
        field={field}
        text={fieldText(field, names, company)}
        chosen={field.id === chosenId}
        highlighted={highlighted}
        onChoose={() => setChosenId(field.id)}
        onDrag={(event) => drag(event, field)}
        onResize={(event) => resize(event, field)}
        onKey={(event) => press(event, field)}
        onDuplicate={() =>
          put(keepOnPage({ ...field, id: crypto.randomUUID(), x: field.x + 16, y: field.y + 32 }))
        }
        onDelete={() => onChange(fields.filter((item) => item.id !== field.id))}
      />
    ),
    ghost: held
      ? createPortal(
          <div
            ref={ghostRef}
            aria-hidden="true"
            style={{ transform: `translate(${held.x}px, ${held.y}px)` }}
            className="pointer-events-none fixed top-0 left-0 z-50 cursor-grabbing"
          >
            <FieldGhost field={held.field} text={fieldText(held.field, names, company)} />
          </div>,
          document.body,
        )
      : null,
  }
}

export { placeOnPage, useFieldEditing }
export type { FieldEditing }
