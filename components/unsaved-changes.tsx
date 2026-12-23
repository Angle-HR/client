'use client'

import { useEffect, useRef, useState } from 'react'

import { Button, Modal, ModalActions } from '@/components/ui'

import type { ReactElement } from 'react'

type Leave = () => void

/** The Navigation API, as far as it is used here: TypeScript has no types for it yet. */
interface NavigateEvent extends Event {
  navigationType: 'push' | 'replace' | 'reload' | 'traverse'
  destination: { index: number }
}
interface Navigation extends EventTarget {
  currentEntry: { index: number } | null
}

/** Set while a page with unsaved edits is open. */
let ask: ((leave: Leave) => void) | null = null

/** For buttons that leave the page: `leave` runs at once, or after "Discard" if edits would be lost. */
function leavePage(leave: Leave): void {
  if (ask) ask(leave)
  else leave()
}

let openingMail = false

/** Opens the person's mail app. The browser counts it as leaving the page, which it isn't. */
function openMail(mailto: string): void {
  openingMail = true
  window.location.assign(mailto)
  openingMail = false
}

/** The link a click is about to follow in this tab, if it leaves this page. */
function linkLeaving(event: MouseEvent): HTMLAnchorElement | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return null
  const link =
    event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self'))
    return null
  // In a text field a click on a link only places the cursor.
  if (link.isContentEditable || !/^https?:$/.test(link.protocol)) return null
  const { origin, pathname, search } = window.location
  const stays = link.origin === origin && link.pathname === pathname && link.search === search
  return stays ? null : link
}

/**
 * Render it while a page holds edits that aren't saved. Leaving then asks first, by a link, a
 * button (through `leavePage`) or the browser's Back and Forward. Reloading or closing the tab
 * gets the browser's own question, the only one it allows.
 *
 * Back and Forward need the Navigation API; a browser without it leaves without asking.
 *
 * Not in Figma: the wording. The dialog is "Discard template?" (10670:732728).
 */
function UnsavedChanges(): ReactElement | null {
  const [leave, setLeave] = useState<Leave | null>(null)
  // After "Discard" on a link or on Back, the same move comes round again and has to pass. Anything
  // the person does after that finds the page still open, so it asks again.
  const passing = useRef(false)

  useEffect(() => {
    // One question at a time: a save that ends meanwhile doesn't change where "Discard" goes.
    const hold = (next: Leave) => setLeave((current: Leave | null) => current ?? next)
    ask = hold

    const onClick = (event: MouseEvent) => {
      const link = passing.current ? null : linkLeaving(event)
      if (!link) return
      event.preventDefault()
      event.stopPropagation()
      hold(() => {
        passing.current = true
        link.click()
      })
    }
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!passing.current && !openingMail) event.preventDefault()
    }
    const { navigation } = window as Window & { navigation?: Navigation }
    const onNavigate = (event: Event) => {
      const { navigationType, destination } = event as NavigateEvent
      if (passing.current || navigationType !== 'traverse' || !event.cancelable) return
      event.preventDefault()
      const steps = destination.index - (navigation?.currentEntry?.index ?? 0)
      hold(() => {
        passing.current = true
        window.history.go(steps)
      })
    }

    const onInput = () => {
      passing.current = false
    }

    // On the window, so it comes before the link's own handler.
    window.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onUnload)
    window.addEventListener('pointerdown', onInput, true)
    window.addEventListener('keydown', onInput, true)
    navigation?.addEventListener('navigate', onNavigate)
    return () => {
      if (ask === hold) ask = null
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('beforeunload', onUnload)
      window.removeEventListener('pointerdown', onInput, true)
      window.removeEventListener('keydown', onInput, true)
      navigation?.removeEventListener('navigate', onNavigate)
    }
  }, [])

  if (!leave) return null
  const stay = () => setLeave(null)
  return (
    <Modal open width={400} gap={28} title="Discard changes?" onClose={stay}>
      <p className="text-body-s leading-19_5 font-medium text-text-secondary">
        Your changes haven’t been saved and will be lost.
      </p>
      <ModalActions>
        <Button variant="primary" size="md" onClick={stay}>
          Keep editing
        </Button>
        <Button
          variant="primary"
          accent="red"
          size="md"
          onClick={() => {
            stay()
            leave()
          }}
        >
          Discard
        </Button>
      </ModalActions>
    </Modal>
  )
}

export { leavePage, openMail, UnsavedChanges }
