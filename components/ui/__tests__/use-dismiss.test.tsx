import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef, useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { useDismiss, type DismissReason } from '../shared/use-dismiss'

afterEach(cleanup)

const closed: string[] = []
afterEach(() => {
  closed.length = 0
})

/** A trigger and a menu. The menu's submenu, when it has one, is drawn as a sibling (as a portal would be). */
function Menu({
  name,
  initiallyOpen = true,
  outsidePress = true,
  takesEscape,
  children,
}: {
  name: string
  initiallyOpen?: boolean
  outsidePress?: boolean
  takesEscape?: (event: KeyboardEvent) => boolean
  children?: (open: boolean) => ReactElement | null
}): ReactElement {
  const [open, setOpen] = useState(initiallyOpen)
  const [renders, setRenders] = useState(0)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  useDismiss(open, {
    inside: [trigger, menu],
    outsidePress,
    takesEscape,
    returnFocus: () => trigger.current,
    // A new function every render, as callers write it.
    onDismiss: (reason: DismissReason) => {
      closed.push(`${name}:${reason}`)
      setOpen(false)
    },
  })
  return (
    <>
      <button ref={trigger} onClick={() => setOpen(true)}>
        {name} trigger
      </button>
      <button onClick={() => setRenders(renders + 1)}>{name} rerender</button>
      {open ? (
        <div ref={menu} data-testid={name}>
          <button>{name} item</button>
        </div>
      ) : null}
      {children?.(open) ?? null}
    </>
  )
}

const key = (target: Element | Document = document.activeElement ?? document.body) =>
  fireEvent.keyDown(target, { key: 'Escape' })

describe('useDismiss', () => {
  it('closes on Escape and gives focus back to the trigger', () => {
    render(<Menu name="a" />)
    screen.getByRole('button', { name: 'a item' }).focus()
    key()
    expect(closed).toEqual(['a:escape'])
    expect(screen.queryByTestId('a')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'a trigger' }))
  })

  it('leaves focus alone when it was elsewhere on the page', () => {
    render(
      <>
        <input aria-label="elsewhere" />
        <Menu name="a" />
      </>,
    )
    const field = screen.getByRole('textbox', { name: 'elsewhere' })
    field.focus()
    key()
    expect(closed).toEqual(['a:escape'])
    expect(document.activeElement).toBe(field)
  })

  it('leaves an Escape that something inside already handled', () => {
    render(<Menu name="a" />)
    const item = screen.getByRole('button', { name: 'a item' })
    item.addEventListener('keydown', (event) => event.preventDefault())
    item.focus()
    key()
    expect(closed).toEqual([])
  })

  it('marks the Escape it handles, so nothing else acts on it', () => {
    render(<Menu name="a" />)
    expect(key()).toBe(false)
  })

  it('gives Escape to the newest layer only, then the next one down', () => {
    render(<Menu name="dialog">{() => <Menu name="menu" />}</Menu>)
    key()
    expect(closed).toEqual(['menu:escape'])
    key()
    expect(closed).toEqual(['menu:escape', 'dialog:escape'])
  })

  it('keeps the order when an older layer re-renders with a new onDismiss', () => {
    render(<Menu name="dialog">{() => <Menu name="menu" />}</Menu>)
    fireEvent.click(screen.getByRole('button', { name: 'dialog rerender' }))
    key()
    expect(closed).toEqual(['menu:escape'])
  })

  it('closes on a press outside, not on one inside or on the trigger', () => {
    render(<Menu name="a" />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'a item' }))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'a trigger' }))
    expect(closed).toEqual([])
    fireEvent.pointerDown(document.body)
    expect(closed).toEqual(['a:outside'])
  })

  it('treats a press in a newer layer, drawn elsewhere, as inside', () => {
    render(<Menu name="menu">{(open) => (open ? <Menu name="submenu" /> : null)}</Menu>)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'submenu item' }))
    expect(closed).toEqual([])
    fireEvent.pointerDown(document.body)
    expect(closed.sort()).toEqual(['menu:outside', 'submenu:outside'])
  })

  it('waits for a tap: a finger that starts a scroll closes nothing', () => {
    render(<Menu name="a" />)
    fireEvent.pointerDown(document.body, { pointerType: 'touch' })
    expect(closed).toEqual([])
    fireEvent.pointerDown(document.body, { pointerType: 'touch' })
    fireEvent.click(document.body)
    expect(closed).toEqual(['a:outside'])
  })

  it('can turn an Escape down, which then goes nowhere', () => {
    render(
      <Menu name="panel" takesEscape={(event) => !(event.target instanceof HTMLInputElement)}>
        {() => <input aria-label="note" />}
      </Menu>,
    )
    const note = screen.getByRole('textbox', { name: 'note' })
    expect(key(note)).toBe(true)
    expect(closed).toEqual([])
    key(document.body)
    expect(closed).toEqual(['panel:escape'])
  })

  it('ignores presses when it only takes Escape', () => {
    render(<Menu name="a" outsidePress={false} />)
    fireEvent.pointerDown(document.body)
    expect(closed).toEqual([])
    key()
    expect(closed).toEqual(['a:escape'])
  })

  const click = (name: string) => act(() => fireEvent.click(screen.getByRole('button', { name })))

  it('does nothing while closed, and takes Escape again once reopened on top', () => {
    render(<Menu name="dialog">{() => <Menu name="menu" initiallyOpen={false} />}</Menu>)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'dialog item' }))
    key(document.body)
    expect(closed).toEqual(['dialog:escape'])
    click('dialog trigger')
    click('menu trigger')
    key(document.body)
    expect(closed).toEqual(['dialog:escape', 'menu:escape'])
  })
})
