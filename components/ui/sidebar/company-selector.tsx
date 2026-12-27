'use client'

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'

import { Avatar } from '../avatar/avatar'
import { IconButton } from '../button/icon-button'
import { MaskIcon } from '../icons/mask-icon'
import { ListItemDefault } from '../list/list-item-default'
import { ListItemSelected } from '../list/list-item-selected'
import { ListItemWithIcon } from '../list/list-item-with-icon'
import { Divider } from '../notification/divider'
import { useDismiss } from '../shared/use-dismiss'
import { usePresence } from '../shared/use-presence'
import { Skeleton } from '../skeleton/skeleton'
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
  /**
   * Not in Figma: while the workspace is still loading, a Skeleton bar stands
   * in for the avatar and name, and the row can't be opened. The toggle works.
   */
  loading?: boolean
  className?: string
}

// The menu and the theme flyout take 150ms in and 100ms out:
// sidebar.figma.ts, SIDEBAR_COMPANY_SELECTOR.
const MENU_CLOSE_MS = 100

// Not in Figma, which only shows the flyout opened by a click: resting the
// pointer on a row that has a flyout opens it too. A short wait stops it
// flashing open as the pointer passes over the row.
const SUBMENU_OPEN_MS = 100
// Moving onto another row closes the flyout after this long, so the pointer
// can cut across the row below on its way into the flyout. Entering the
// flyout cancels it.
const SUBMENU_CLOSE_MS = 300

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
  loading = false,
  className = '',
}: CompanySelectorProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const [submenuKey, setSubmenuKey] = useState<string | null>(null)
  const [submenuTop, setSubmenuTop] = useState(32)
  const submenuTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const listId = useId()

  function cancelSubmenuTimer() {
    clearTimeout(submenuTimer.current)
  }
  useEffect(() => cancelSubmenuTimer, [])

  function setOpen(next: boolean) {
    if (controlledOpen === undefined) setInternalOpen(next)
    onToggle?.(next)
    if (!next) {
      cancelSubmenuTimer()
      setSubmenuKey(null)
    }
  }

  // The flyout hangs off the row that opened it, 3px above the row's top so
  // its first item lines up with the row. Measured against the menu (the row's
  // offsetParent) and added to the menu's layout top, so the menu's slide-in
  // can't shift it.
  function openSubmenu(key: string, row: HTMLElement) {
    cancelSubmenuTimer()
    const menu = row.offsetParent as HTMLElement | null
    const rowTop = row.getBoundingClientRect().top
    setSubmenuTop(
      menu
        ? menu.offsetTop + rowTop - menu.getBoundingClientRect().top - 3
        : rowTop - (wrapperRef.current?.getBoundingClientRect().top ?? 0) - 3,
    )
    setSubmenuKey(key)
  }

  // Hover only: a tap fires pointerenter just before its click, and the click
  // does the work.
  const isTouch = (event: ReactPointerEvent) => event.pointerType === 'touch'

  function hoverSubmenuRow(key: string, event: ReactPointerEvent<HTMLLIElement>) {
    if (isTouch(event)) return
    cancelSubmenuTimer()
    if (submenuKey === key) return
    const row = event.currentTarget
    submenuTimer.current = setTimeout(() => openSubmenu(key, row), SUBMENU_OPEN_MS)
  }

  function hoverPlainRow(event: ReactPointerEvent<HTMLLIElement>) {
    if (isTouch(event)) return
    cancelSubmenuTimer()
    if (submenuKey === null) return
    submenuTimer.current = setTimeout(() => setSubmenuKey(null), SUBMENU_CLOSE_MS)
  }

  useDismiss(open, {
    inside: [wrapperRef],
    onDismiss: () => setOpen(false),
    returnFocus: () => triggerRef.current,
  })

  const menuMounted = usePresence(open, MENU_CLOSE_MS)
  // The flyout keeps the last submenu it showed while it fades out.
  const [flyoutKey, setFlyoutKey] = useState<string | null>(null)
  if (submenuKey !== null && submenuKey !== flyoutKey) setFlyoutKey(submenuKey)
  const flyoutShown = open && submenuKey !== null
  const flyoutMounted = usePresence(flyoutShown, MENU_CLOSE_MS)
  const activeSubmenu = menuItems.find((item) => item.key === flyoutKey)?.submenu

  return (
    <div
      ref={wrapperRef}
      // Figma: open, one 28px row, the toggle 12px after the items; closed, the
      // toggle sits 12px under the avatar (28 + 12 + 28). Not in Figma: the
      // row grows to that height and the toggle glides between the two spots
      // with the sidebar (200ms, strong ease-out), instead of jumping.
      className={`relative w-full transition-[height] duration-200 ease-out-strong motion-reduce:transition-none ${
        collapsed ? 'h-[68px]' : 'h-[28px]'
      } ${className}`}
      aria-busy={loading || undefined}
    >
      {loading ? (
        // The trigger's 28px row and 8px sides; the bar is the loading row's 17px.
        <span className="flex h-[28px] w-fit items-center px-[8px]">
          <Skeleton className={collapsed ? 'size-[14px]' : 'h-[17px] w-[108px]'} />
        </span>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(!open)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={collapsed ? currentCompany.name : undefined}
          // Figma's items row hugs its content (the toggle's frame takes the
          // rest): hover is bg/Transparent/lighter, 50ms ease in, out ease out.
          // Open, it leaves the toggle its 30px and the 12px gap before it.
          className={`flex h-[28px] min-w-0 items-center rounded-sm-8 px-[8px] text-left transition-colors duration-50 ease-figma-out hover:bg-bg-transparent-lighter hover:ease-figma-in ${
            collapsed ? '' : 'max-w-[calc(100%-42px)]'
          }`}
        >
          <CompanySelectorItem
            name={currentCompany.name}
            avatarUrl={currentCompany.avatarUrl}
            hideName={collapsed}
          />
        </button>
      )}

      {/* The toggle sits in its own box and fills it. Open, Figma's 30 × 28
          box at the row's end (2px top and bottom, 3px each side, so the
          24px "light w hover" Icon Button: Figma's "light" one shows nothing on
          hover; the user's call, 27 Dec). Collapsed, the Tetiary one under the
          avatar. Not in Figma, whose rail toggle is 24px: there it is the
          items' 33 × 27 at their left edge (sidebar.figma.ts). The box eases
          between the two with the sidebar, and the button follows it. */}
      <span
        className={`absolute flex transition-[top,left,width,height,padding] duration-200 ease-out-strong motion-reduce:transition-none ${
          collapsed
            ? 'top-[40px] left-0 h-[27px] w-[33px] p-0'
            : 'top-0 left-[calc(100%-30px)] h-[28px] w-[30px] px-[3px] py-[2px]'
        }`}
      >
        <IconButton
          variant={collapsed ? 'tertiary' : 'light-w-hover'}
          size="sm"
          className="size-full!"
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
          // Fades in from 5px higher, and back out the same way. Over the
          // page's pinned toolbar (10) and the line round it (20).
          className={`absolute top-[32px] left-0 z-30 max-h-[240px] w-[246px] rounded-lg-12! transition-[opacity,translate] ease-out-strong motion-reduce:transition-none ${
            open
              ? 'duration-150 starting:-translate-y-[5px] starting:opacity-0'
              : 'pointer-events-none duration-100 -translate-y-[5px] opacity-0'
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
                      // Not in Figma, which has no workspace list: square
                      // like the selector's own avatar.
                      <Avatar
                        size={14}
                        circular={false}
                        type={company.avatarUrl ? 'image-border' : 'initials'}
                        src={company.avatarUrl}
                        text={company.name[0]}
                        aria-hidden
                      />
                    }
                    onClick={() => onSwitchCompany?.(company.id)}
                    onPointerEnter={hoverPlainRow}
                  />
                ))}
                <li role="presentation" className="flex h-[4px] items-center">
                  {/* Figma's Divider, padded, across the full row. */}
                  <Divider padded />
                </li>
              </>
            )}
            {menuItems.map((item) => {
              const handleClick = (event: { currentTarget: HTMLElement }) => {
                if (item.submenu) {
                  // A click opens the flyout and leaves it open: hovering has
                  // usually opened it already, so a toggle would shut it again.
                  openSubmenu(item.key, event.currentTarget)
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
                      onPointerEnter={(event) => hoverSubmenuRow(item.key, event)}
                    />
                  ) : (
                    <ListItemDefault
                      mainText={item.label}
                      icon={item.icon}
                      withIcon={!!item.icon}
                      onClick={handleClick}
                      onPointerEnter={hoverPlainRow}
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
          className={`absolute left-[241px] z-30 w-[202px] rounded-lg-12! transition-[opacity,translate] ease-out-strong motion-reduce:transition-none ${
            flyoutShown
              ? 'duration-150 starting:-translate-x-[20px] starting:-translate-y-[11px] starting:opacity-0'
              : 'pointer-events-none duration-100 -translate-x-[20px] -translate-y-[11px] opacity-0'
          }`}
          style={{ top: submenuTop }}
        >
          <ul role="listbox" className="flex w-full flex-col" onPointerEnter={cancelSubmenuTimer}>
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
