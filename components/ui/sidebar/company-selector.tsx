'use client'

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'

import { Avatar } from '../avatar/avatar'
import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { ListItemDefault } from '../list/list-item-default'
import { ListItemSelected } from '../list/list-item-selected'
import { ListItemWithIcon } from '../list/list-item-with-icon'
import { Divider } from '../notification/divider'
import { Slots } from '../slots/slots'

import { CompanySelectorItem } from './company-selector-item'

interface CompanySelectorSubmenuItem {
  key: string
  label: string
  icon?: ReactNode
  selected?: boolean
  onClick?: () => void
}

interface CompanySelectorMenuItem {
  key: string
  label: string
  icon?: ReactNode
  onClick?: () => void
  submenu?: CompanySelectorSubmenuItem[]
  /** Starts a new group — the Figma menu splits its rows with dividers. */
  dividerBefore?: boolean
}

interface CompanySelectorCompany {
  id: string
  name: string
  avatarUrl?: string
}

interface CompanySelectorProps {
  currentCompany: { name: string; avatarUrl?: string }
  /**
   * The menu shown in Figma's own mockup (Account settings, Workspace
   * settings, Theme, Sign out, etc.) — not documented in Outline, which
   * only describes company-switching. Left empty by default rather than
   * baking in assumed copy; pass what the consuming screen needs.
   */
  menuItems?: CompanySelectorMenuItem[]
  /** Outline's documented purpose — switching workspace. Opt-in since
   * Figma's example frame doesn't show this list at all. */
  companies?: CompanySelectorCompany[]
  onSwitchCompany?: (companyId: string) => void
  open?: boolean
  onToggle?: (open: boolean) => void
  /**
   * Rail mode: the workspace name and chevron drop away, leaving the avatar
   * stacked above the toggle — Figma's `openSidebar=false` variant.
   */
  collapsed?: boolean
  iconButtonLabel?: string
  onIconButtonIcon?: ReactNode
  onIconButtonClick?: () => void
  className?: string
}

// Figma Smart animates the menu and the theme flyout in and out over 50ms
// (ease in): sidebar.figma.ts, SIDEBAR_COMPANY_SELECTOR.
const MENU_MS = 50

/** Keeps something mounted for `ms` after it hides, so it can fade out. */
function usePresence(shown: boolean, ms: number) {
  const [mounted, setMounted] = useState(shown)
  if (shown && !mounted) setMounted(true)
  useEffect(() => {
    if (shown || !mounted) return
    const timer = window.setTimeout(() => setMounted(false), ms)
    return () => window.clearTimeout(timer)
  }, [shown, mounted, ms])
  return mounted
}

function CompanySelector({
  currentCompany,
  menuItems = [],
  companies,
  onSwitchCompany,
  open: controlledOpen,
  onToggle,
  collapsed = false,
  iconButtonLabel = 'Open sidebar settings',
  onIconButtonIcon,
  onIconButtonClick,
  className = '',
}: CompanySelectorProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const [submenuKey, setSubmenuKey] = useState<string | null>(null)
  const [submenuTop, setSubmenuTop] = useState(32)
  const listId = useId()

  function setOpen(next: boolean) {
    if (controlledOpen === undefined) setInternalOpen(next)
    onToggle?.(next)
    if (!next) setSubmenuKey(null)
  }

  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const menuMounted = usePresence(open, MENU_MS)
  // The flyout keeps the last submenu it showed while it fades out.
  const [flyoutKey, setFlyoutKey] = useState<string | null>(null)
  if (submenuKey !== null && submenuKey !== flyoutKey) setFlyoutKey(submenuKey)
  const flyoutShown = open && submenuKey !== null
  const flyoutMounted = usePresence(flyoutShown, MENU_MS)
  const activeSubmenu = menuItems.find((item) => item.key === flyoutKey)?.submenu

  return (
    <div
      ref={wrapperRef}
      className={`relative flex gap-[12px] ${
        collapsed ? 'flex-col items-start justify-center' : 'w-full items-center'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={collapsed ? currentCompany.name : undefined}
        // Figma's items row hugs its content (the toggle's frame takes the
        // rest): hover is bg/Transparent/lighter, 50ms ease in, out ease out.
        className={`flex h-[28px] cursor-pointer items-center rounded-sm-8 px-[8px] text-left transition-colors duration-50 ease-figma-out hover:bg-bg-transparent-lighter hover:ease-figma-in ${
          collapsed ? 'shrink-0' : 'min-w-0'
        }`}
      >
        <CompanySelectorItem
          name={currentCompany.name}
          avatarUrl={currentCompany.avatarUrl}
          hideName={collapsed}
        />
      </button>

      {/* The toggle sits in its own 28px-tall box, inset 3px from the edge:
          filling the rest of the row and right-aligned when open, under the
          avatar when collapsed. Figma uses the "light" Icon Button open and
          the Tetiary one collapsed. */}
      <span
        className={`flex h-[28px] items-center px-[3px] ${collapsed ? 'shrink-0' : 'flex-1 justify-end'}`}
      >
        <IconButton
          variant={collapsed ? 'tertiary' : 'light'}
          size="sm"
          icon={
            onIconButtonIcon ?? <MaskIcon src="/dashboard/icons/sidebar-outline.svg" size={14} />
          }
          aria-label={iconButtonLabel}
          onClick={onIconButtonClick}
        />
      </span>

      {menuMounted && (
        <Slots
          background="light"
          padding="tight"
          shadow="small"
          scrollable
          // Fades in from 5px higher, and back out the same way.
          className={`absolute top-[32px] left-0 z-10 max-h-[240px] w-[246px] rounded-lg-12! transition-[opacity,translate] duration-50 ease-figma-in motion-reduce:transition-none ${
            open
              ? 'starting:-translate-y-[5px] starting:opacity-0'
              : 'pointer-events-none -translate-y-[5px] opacity-0'
          }`}
        >
          <ul id={listId} role="listbox" className="flex w-full flex-col">
            {companies && companies.length > 0 && (
              <>
                {companies.map((company) => (
                  <ListItemDefault
                    key={company.id}
                    mainText={company.name}
                    withIcon={false}
                    leadingVisual={
                      <Avatar
                        size={14}
                        type={company.avatarUrl ? 'image-border' : 'initials'}
                        src={company.avatarUrl}
                        text={company.name[0]}
                        aria-hidden
                      />
                    }
                    onClick={() => onSwitchCompany?.(company.id)}
                  />
                ))}
                <li role="presentation" className="flex h-[4px] items-center">
                  {/* Figma's Divider, padded, across the full row. */}
                  <Divider padded />
                </li>
              </>
            )}
            {menuItems.map((item) => {
              const handleClick = (event: ReactMouseEvent<HTMLLIElement>) => {
                if (item.submenu) {
                  // The flyout hangs off the row that opened it, 3px above the
                  // row's top so its first item lines up with the row. Measured
                  // against the menu (the row's offsetParent) and added to the
                  // menu's layout top, so the menu's slide-in can't shift it.
                  const row = event.currentTarget
                  const menu = row.offsetParent as HTMLElement | null
                  const rowTop = row.getBoundingClientRect().top
                  setSubmenuTop(
                    menu
                      ? menu.offsetTop + rowTop - menu.getBoundingClientRect().top - 3
                      : rowTop - (wrapperRef.current?.getBoundingClientRect().top ?? 0) - 3,
                  )
                  setSubmenuKey((k) => (k === item.key ? null : item.key))
                  return
                }
                item.onClick?.()
                setOpen(false)
              }
              return (
                <Fragment key={item.key}>
                  {item.dividerBefore && (
                    <li role="presentation" className="flex h-[4px] items-center">
                      {/* Figma's Divider, padded, across the full row. */}
                      <Divider padded />
                    </li>
                  )}
                  {/* Rows that open a flyout are Figma's "List Item/with Icon",
                      carrying the trailing chevron. Figma keeps the row at Rest
                      while its flyout is open; it only fills on hover. */}
                  {item.submenu ? (
                    <ListItemWithIcon
                      mainText={item.label}
                      icon={item.icon}
                      withIcon={!!item.icon}
                      trailingIcon={
                        // The icon file keeps Figma's 16px frame: the arrow is
                        // 5.5 × 9.9px in the 14px box, not stretched to fill it.
                        <span className="inline-flex text-text-tertiary">
                          <MaskIcon src="/dashboard/icons/chevron-right-outline.svg" size={14} />
                        </span>
                      }
                      onClick={handleClick}
                    />
                  ) : (
                    <ListItemDefault
                      mainText={item.label}
                      icon={item.icon}
                      withIcon={!!item.icon}
                      onClick={handleClick}
                      className="w-full!"
                    />
                  )}
                </Fragment>
              )
            })}
          </ul>
        </Slots>
      )}

      {/* A sibling of the main panel, not nested inside it — Slots clips its
          own content to its rounded corners (needed for the scroll-fade
          mechanism), which would invisibly clip a flyout rendered as its
          child. It overlaps the panel's right edge by 5px, as in the design. */}
      {menuMounted && flyoutMounted && activeSubmenu && (
        <Slots
          background="light"
          padding="tight"
          shadow="small"
          // Fades in from 20px left and 11px higher, where Figma's closed
          // state keeps it, and back out the same way.
          className={`absolute left-[241px] z-20 w-[202px] rounded-lg-12! transition-[opacity,translate] duration-50 ease-figma-in motion-reduce:transition-none ${
            flyoutShown
              ? 'starting:-translate-x-[20px] starting:-translate-y-[11px] starting:opacity-0'
              : 'pointer-events-none -translate-x-[20px] -translate-y-[11px] opacity-0'
          }`}
          style={{ top: submenuTop }}
        >
          <ul role="listbox" className="flex w-full flex-col">
            {activeSubmenu.map((sub) => (
              <ListItemSelected
                key={sub.key}
                mainText={sub.label}
                icon={sub.icon}
                withIcon={!!sub.icon}
                selected={sub.selected}
                onClick={() => {
                  sub.onClick?.()
                  setOpen(false)
                }}
                className="w-full!"
              />
            ))}
          </ul>
        </Slots>
      )}
    </div>
  )
}

export { CompanySelector }
export type {
  CompanySelectorProps,
  CompanySelectorMenuItem,
  CompanySelectorSubmenuItem,
  CompanySelectorCompany,
}
