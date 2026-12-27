// The sidebar's edge: a click closes or opens it, a drag changes its width.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it } from 'vitest'

import {
  SIDEBAR_WIDTH_INIT_SCRIPT,
  SIDEBAR_WIDTH_KEY,
  SIDEBAR_WIDTH_VAR,
} from '@/lib/sidebar-width'

import { Sidebar } from '../sidebar/sidebar'

const root = document.documentElement
const saved = () => root.style.getPropertyValue(SIDEBAR_WIDTH_VAR)

afterEach(() => {
  cleanup()
  localStorage.clear()
  root.style.removeProperty(SIDEBAR_WIDTH_VAR)
})

function Shell({ closed = false }: { closed?: boolean }) {
  const [collapsed, setCollapsed] = useState(closed)
  return (
    <Sidebar collapsed={collapsed} onEdgeToggle={() => setCollapsed((was) => !was)}>
      <p>{collapsed ? 'closed' : 'open'}</p>
    </Sidebar>
  )
}
const edge = () => screen.getByRole('separator', { name: 'Sidebar width' })
const sidebar = () => screen.getByRole('navigation')
const at = (clientX: number) => ({ clientX, button: 0, isPrimary: true, pointerId: 1 })

function drag(...xs: number[]) {
  fireEvent.pointerDown(edge(), at(xs[0]!))
  for (const x of xs.slice(1)) fireEvent.pointerMove(edge(), at(x))
}

it('a click closes it, and another opens it', () => {
  render(<Shell />)
  drag(220, 222)
  fireEvent.pointerUp(edge(), at(222))
  expect(screen.getByText('closed')).toBeInTheDocument()
  drag(49)
  fireEvent.pointerUp(edge(), at(49))
  expect(screen.getByText('open')).toBeInTheDocument()
  expect(saved()).toBe('')
})

it('a drag follows the pointer between 220 and 320px, and the width is kept', () => {
  render(<Shell />)
  drag(221, 281)
  expect(sidebar().style.getPropertyValue('--sidebar-open')).toBe('280px')
  expect(sidebar()).toHaveAttribute('data-resizing')
  fireEvent.pointerMove(edge(), at(900))
  expect(sidebar().style.getPropertyValue('--sidebar-open')).toBe('320px')
  fireEvent.pointerMove(edge(), at(271))
  fireEvent.pointerUp(edge(), at(271))
  expect(saved()).toBe('270px')
  expect(localStorage.getItem(SIDEBAR_WIDTH_KEY)).toBe('270')
  expect(sidebar().style.getPropertyValue('--sidebar-open')).toBe('')
  expect(sidebar()).not.toHaveAttribute('data-resizing')
  expect(edge()).toHaveAttribute('aria-valuenow', '270')
  expect(screen.getByText('open')).toBeInTheDocument()
})

it('dragged far enough in it closes, and back out it opens, in the same drag', () => {
  render(<Shell />)
  drag(220, 150)
  expect(screen.getByText('open')).toBeInTheDocument()
  fireEvent.pointerMove(edge(), at(120))
  expect(screen.getByText('closed')).toBeInTheDocument()
  fireEvent.pointerMove(edge(), at(250))
  expect(screen.getByText('open')).toBeInTheDocument()
  fireEvent.pointerMove(edge(), at(60))
  fireEvent.pointerUp(edge(), at(60))
  expect(screen.getByText('closed')).toBeInTheDocument()
  // It opens again at the width it had before the drag.
  expect(saved()).toBe('')
})

it('drags open from the rail', () => {
  render(<Shell closed />)
  drag(49, 290)
  fireEvent.pointerUp(edge(), at(290))
  expect(screen.getByText('open')).toBeInTheDocument()
  expect(saved()).toBe('290px')
})

it('the line fades to both ends, darkest at the pointer and darker still while dragged', () => {
  render(<Shell />)
  const line = edge().firstElementChild as HTMLElement
  expect(line.className).toContain('var(--edge-y,50%)')
  fireEvent.pointerMove(edge(), { ...at(220), clientY: 300 })
  expect(line.style.getPropertyValue('--edge-y')).toBe('300px')
  expect(line).toHaveClass('opacity-0', 'group-hover/edge:opacity-40')
  drag(220, 260)
  fireEvent.pointerMove(edge(), { ...at(260), clientY: 410 })
  expect(line.style.getPropertyValue('--edge-y')).toBe('410px')
  expect(line).toHaveClass('opacity-100')
  fireEvent.pointerUp(edge(), at(260))
  fireEvent.keyDown(edge(), { key: 'ArrowRight' })
  expect(line.style.getPropertyValue('--edge-y')).toBe('')
})

it('works from the keyboard', () => {
  render(<Shell />)
  fireEvent.keyDown(edge(), { key: 'ArrowRight' })
  expect(edge()).toHaveAttribute('aria-valuenow', '230')
  fireEvent.keyDown(edge(), { key: 'ArrowLeft' })
  fireEvent.keyDown(edge(), { key: 'ArrowLeft' })
  expect(screen.getByText('closed')).toBeInTheDocument()
  fireEvent.keyDown(edge(), { key: 'Enter' })
  expect(screen.getByText('open')).toBeInTheDocument()
})

it('the saved width is on the page before it draws, unless it makes no sense', () => {
  const run = (value: string) => {
    root.style.removeProperty(SIDEBAR_WIDTH_VAR)
    localStorage.setItem(SIDEBAR_WIDTH_KEY, value)
    new Function(SIDEBAR_WIDTH_INIT_SCRIPT)()
    return saved()
  }
  expect(run('300')).toBe('300px')
  expect(run('9000')).toBe('')
  expect(run('red')).toBe('')
})

it('without the handle it stays 220px', () => {
  render(<Sidebar>nav</Sidebar>)
  expect(screen.queryByRole('separator')).toBeNull()
  expect(sidebar()).toHaveClass('w-[220px]')
})
