'use client'

import { useRouter } from 'next/navigation'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { createPortal } from 'react-dom'

import { Button } from '@/components/ui/button'
import { MaskIcon } from '@/components/ui/icons'
import { ListItemDefault } from '@/components/ui/list/list-item-default'
import { HIDE_NATIVE, Scrollbar } from '@/components/ui/list/scrollbar'
import { Overlay } from '@/components/ui/sidebar'
import { Slots } from '@/components/ui/slots/slots'
import { DOCS_HOME, DOCS_NAV, DOCS_PLAYGROUND, type DocsNavItem } from '@/docs/nav'

/*
 * The docs' ⌘K search. Figma's Components page has no search menu or command
 * palette; this is built from what it does have:
 *   - the panel is Slots (Light, tight padding) with Figma's scrollbar,
 *   - each result is a 32px List Item, the group's name as right sub-text,
 *   - the search field and the empty row follow the 🚧 Components work shop
 *     page: "Menu/.Subcomponents/Menu Search" (3091:43165) and
 *     "Menu Item/No Results" (3091:43313).
 * Not in Figma: the palette's width and position, the scrim, the trigger
 * button, the shortcut, keyboard handling and the search keywords. It opens
 * and closes without animation: it's a keyboard shortcut, used many times a
 * day.
 */

interface SearchEntry extends DocsNavItem {
  /** The sidebar group it sits in, shown as the row's sub-text. */
  group: string
  /** Its place in the sidebar, which breaks ties. */
  order: number
}

const ENTRIES: SearchEntry[] = [
  { ...DOCS_HOME, group: 'Docs', order: 0 },
  { ...DOCS_PLAYGROUND, group: 'Docs', order: 1 },
  ...DOCS_NAV.flatMap((group) => group.items.map((item) => ({ ...item, group: group.title }))).map(
    (entry, index) => ({ ...entry, order: index + 2 }),
  ),
]

/**
 * How well an entry matches: 5 for the exact name, 4 when the name starts
 * with the query, 3 when one of its words does, 2 when the name contains it,
 * 1 when every word of the query is somewhere in the name, group or keywords.
 */
function score(entry: SearchEntry, query: string, words: string[]) {
  const label = entry.label.toLowerCase()
  if (label === query) return 5
  if (label.startsWith(query)) return 4
  if (label.split(/\s+/).some((word) => word.startsWith(query))) return 3
  if (label.includes(query)) return 2
  // A keyword that is the whole query beats one that only contains it:
  // "dropdown" finds Selection before the page with "dropdown item".
  if (entry.keywords?.some((keyword) => keyword.toLowerCase() === query)) return 1.5
  const haystack = [label, entry.group, ...(entry.keywords ?? [])].join(' ').toLowerCase()
  return words.every((word) => haystack.includes(word)) ? 1 : 0
}

function searchDocs(rawQuery: string): SearchEntry[] {
  const query = rawQuery.trim().toLowerCase()
  if (!query) return ENTRIES
  const words = query.split(/\s+/)
  return ENTRIES.map((entry) => ({ entry, score: score(entry, query, words) }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.order - b.entry.order)
    .map((result) => result.entry)
}

const subscribeNever = () => () => {}

/** ⌘ on Apple keyboards, Ctrl elsewhere. The server assumes a Mac. */
function useIsMac() {
  return useSyncExternalStore(
    subscribeNever,
    () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    () => true,
  )
}

function DocsSearchDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const optionId = (index: number) => `${listId}-option-${index}`

  const results = useMemo(() => searchDocs(query), [query])
  const activeIndex = Math.min(active, results.length - 1)

  // Focus the field on open; give focus back to whatever had it on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    inputRef.current?.focus()
    return () => previouslyFocused?.focus()
  }, [])

  // Keep the highlighted row in view as the arrows move it.
  useEffect(() => {
    if (activeIndex < 0) return
    document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex])

  function go(entry: SearchEntry | undefined) {
    if (!entry) return
    onClose()
    router.push(entry.href)
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    const last = results.length - 1
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActive(activeIndex >= last ? 0 : activeIndex + 1)
        break
      case 'ArrowUp':
        event.preventDefault()
        setActive(activeIndex <= 0 ? last : activeIndex - 1)
        break
      case 'Home':
      case 'End':
        // Only when the field is empty: otherwise they move the caret.
        if (query) return
        event.preventDefault()
        setActive(event.key === 'Home' ? 0 : last)
        break
      case 'Enter':
        event.preventDefault()
        go(results[activeIndex])
        break
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        onClose()
        break
      case 'Tab':
        // The field is the only stop in the dialog; focus stays in it.
        event.preventDefault()
        break
    }
  }

  // The pointer highlights the row it moves over, the same row the arrows
  // would, so there's only ever one highlighted row.
  function onPointerMove(event: ReactMouseEvent<HTMLUListElement>) {
    const option = (event.target as HTMLElement).closest('[role="option"]')
    if (!option || !listRef.current) return
    const index = Array.from(listRef.current.querySelectorAll('[role="option"]')).indexOf(option)
    if (index >= 0 && index !== activeIndex) setActive(index)
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center px-[16px] pt-[12vh]">
      <Overlay onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search the docs"
        className="relative z-50 w-[500px] max-w-full"
      >
        <Slots background="light" padding="tight" className="rounded-lg-12!">
          {/* Figma's Menu Search: 36px, 8px each side, a 1px border/light
              line under it, Body/S Medium text/light placeholder and Regular
              text/primary once typed. */}
          <div className="flex h-[37px] shrink-0 items-center border-b border-border-light px-[8px]">
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-label="Search components"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
              autoComplete="off"
              spellCheck={false}
              placeholder="Search components"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setActive(0)
              }}
              onKeyDown={onKeyDown}
              className="h-full min-w-0 flex-1 bg-transparent text-body-s leading-[18.2px] font-normal text-text-primary outline-none placeholder:font-medium placeholder:text-text-light"
            />
          </div>
          <div className="relative mt-[4px] flex min-h-0">
            <div
              ref={scrollRef}
              className={`max-h-[min(392px,60vh)] min-w-0 flex-1 overflow-y-auto overscroll-contain ${HIDE_NATIVE}`}
            >
              <ul
                ref={listRef}
                id={listId}
                role="listbox"
                aria-label="Results"
                onMouseMove={onPointerMove}
                className="flex w-full flex-col"
              >
                {results.map((entry, index) => {
                  const isActive = index === activeIndex
                  return (
                    <ListItemDefault
                      key={entry.href}
                      id={optionId(index)}
                      mainText={entry.label}
                      subText={entry.group}
                      subTextAlignment="right"
                      withIcon={false}
                      state={isActive ? 'hover' : undefined}
                      selected={isActive}
                      onClick={() => go(entry)}
                      // Only the highlighted row fills: a row left under a
                      // resting pointer doesn't, once the arrows move on.
                      className={isActive ? '' : 'hover:bg-transparent!'}
                    />
                  )
                })}
              </ul>
              {results.length === 0 && (
                // Figma's "Menu Item/No Results": a 32px row, 4px each side,
                // Body/S Regular in text/light.
                <p
                  role="status"
                  className="flex h-[32px] items-center px-[4px] text-body-s font-normal text-text-light"
                >
                  No results
                </p>
              )}
            </div>
            <Scrollbar target={scrollRef} />
          </div>
        </Slots>
      </div>
    </div>,
    document.body,
  )
}

/**
 * The header's search button, and ⌘K (Ctrl+K off a Mac) from anywhere in the
 * docs. Pressing the shortcut again closes it.
 */
function DocsSearch() {
  const [open, setOpen] = useState(false)
  const isMac = useIsMac()

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return
      if (event.altKey || event.shiftKey) return
      event.preventDefault()
      setOpen((value) => !value)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Search components"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        aria-haspopup="dialog"
        aria-expanded={open}
        iconPrefix={<MaskIcon src="/dashboard/icons/magnifying-glass-outline.svg" size={14} />}
        onClick={() => setOpen(true)}
      >
        Search
        <kbd className="ml-[8px] hidden font-sans text-text-light md:inline">
          {isMac ? '⌘K' : 'Ctrl K'}
        </kbd>
      </Button>
      {open && <DocsSearchDialog onClose={() => setOpen(false)} />}
    </>
  )
}

export { DocsSearch, searchDocs }
