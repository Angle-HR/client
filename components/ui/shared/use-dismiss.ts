'use client'

import { useEffect, useEffectEvent, useLayoutEffect, useRef, type RefObject } from 'react'

type DismissReason = 'escape' | 'outside'

interface DismissOptions {
  /**
   * What counts as inside: the menu, its trigger, and any part drawn
   * elsewhere. A press there doesn't close it.
   */
  inside?: ReadonlyArray<RefObject<HTMLElement | null>>
  /** Close it. The reason says whether it was Escape or a press outside. */
  onDismiss: (reason: DismissReason) => void
  /**
   * Close on a press outside too (the default). Off for layers that only
   * take Escape: dialogs with their own backdrop, a selection.
   */
  outsidePress?: boolean
  /**
   * Where focus goes after Escape (usually the trigger), when focus was
   * inside or nowhere. Focus elsewhere on the page stays put.
   */
  returnFocus?: () => HTMLElement | null | undefined
  /**
   * Whether an Escape is for it (default: every one). One it turns down does
   * nothing, and doesn't go to the layer below either.
   */
  takesEscape?: (event: KeyboardEvent) => boolean
}

interface Layer {
  inside: ReadonlyArray<RefObject<HTMLElement | null>>
}

/** Open layers, oldest first. Only the newest one takes Escape. */
const layers: Layer[] = []

/** Layers the current commit has opened, in the order their layout effects ran. */
let opening: Layer[] = []

/**
 * A commit runs all its layout effects, children first, before its passive
 * effects; and a commit's passive effects run before the next commit starts.
 * So the layers one commit opened go on top in reverse: a panel that opens
 * with a menu inside it already open sits under the menu.
 */
function placeOpening(): void {
  layers.push(...opening.reverse())
  opening = []
}

function remove(list: Layer[], layer: Layer): void {
  const at = list.indexOf(layer)
  if (at >= 0) list.splice(at, 1)
}

const NOTHING: ReadonlyArray<RefObject<HTMLElement | null>> = []

function holds(layer: Layer, node: Node | null): boolean {
  return node !== null && layer.inside.some((ref) => ref.current?.contains(node))
}

/**
 * Closes a menu, popover or dialog the same way everywhere.
 *
 * - **Escape** goes to the newest open layer only, so a menu in a dialog
 *   closes before the dialog. An Escape something inside already handled
 *   (`preventDefault`, as lists that close themselves do) is left alone;
 *   one this hook handles is marked the same way.
 * - **A press outside** (`pointerdown`) closes it. A press in a layer opened
 *   after it, such as a submenu drawn elsewhere, doesn't. A finger waits for
 *   the tap's click, so starting a scroll doesn't close anything.
 *
 * It stays registered while `open`; new callbacks each render don't restart
 * it or change its place in the order. Pass the same refs every render.
 * Layers without a press outside (a dialog with its own backdrop, a
 * selection that Escape clears) still take part, so Escape reaches them last.
 */
function useDismiss(
  open: boolean,
  { inside = NOTHING, onDismiss, outsidePress = true, returnFocus, takesEscape }: DismissOptions,
): void {
  const dismiss = useEffectEvent((reason: DismissReason) => onDismiss(reason))
  const focusBack = useEffectEvent(() => returnFocus?.())
  const wanted = useEffectEvent((event: KeyboardEvent) => takesEscape?.(event) ?? true)

  const opened = useRef<Layer | null>(null)
  useLayoutEffect(() => {
    if (!open) return
    const layer: Layer = { inside }
    opened.current = layer
    opening.push(layer)
    return () => {
      remove(opening, layer)
      remove(layers, layer)
    }
    // The refs in `inside` are read when it opens; callers pass the same ones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    const layer = opened.current
    if (!open || !layer) return
    placeOpening()

    const isOutside = (node: Node | null): boolean =>
      !holds(layer, node) &&
      !layers.slice(layers.indexOf(layer) + 1).some((later) => holds(later, node))

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
      if (layers[layers.length - 1] !== layer || !wanted(event)) return
      event.preventDefault()
      const target = focusBack()
      const active = document.activeElement
      if (target && (active === null || active === document.body || holds(layer, active))) {
        target.focus({ preventScroll: true })
      }
      dismiss('escape')
    }

    let tapPending = false
    function onPointerDown(event: PointerEvent): void {
      tapPending = false
      if (!isOutside(event.target as Node)) return
      if (event.pointerType === 'touch') tapPending = true
      else dismiss('outside')
    }
    function onClick(event: MouseEvent): void {
      if (!tapPending) return
      tapPending = false
      if (isOutside(event.target as Node)) dismiss('outside')
    }

    document.addEventListener('keydown', onKeyDown)
    if (outsidePress) {
      document.addEventListener('pointerdown', onPointerDown, true)
      document.addEventListener('click', onClick, true)
    }
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('click', onClick, true)
    }
  }, [open, outsidePress])
}

export { useDismiss }
export type { DismissOptions, DismissReason }
