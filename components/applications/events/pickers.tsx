'use client'

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type RefObject,
} from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Floating, clampLeft, toAnchor, type AnchorRect } from '@/components/jobs/floating'
import { ListItemDefault, ListItemSelected, TextButton } from '@/components/ui'
import {
  FloatingInput,
  FloatingInputSearch,
  FloatingInputSection,
} from '@/components/ui/floating-input'
import { PROVIDERS, providerLabel, zoneLabel, zoneRow } from '@/lib/applications/events'
import { timeZones } from '@/lib/applications/time'

import type { MeetingProvider } from '@/lib/applications/events'

/** Under its button, or above it when there's more room there. */
function underOrOver(
  anchor: AnchorRect,
  size: { width: number; height: number },
  gap = 4,
): { top: number; left: number } {
  const below = anchor.bottom + gap
  const over = anchor.top - gap - size.height
  const fits = below + size.height <= window.innerHeight - 8
  return {
    top: fits || over < 8 ? below : over,
    left: clampLeft(anchor.left, size.width),
  }
}

/** Opens and closes a list from its button. */
function useAnchor<T extends HTMLElement>(): {
  button: RefObject<T | null>
  anchor: AnchorRect | null
  toggle: () => void
  close: () => void
} {
  const button = useRef<T>(null)
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  return {
    button,
    anchor,
    toggle: () =>
      setAnchor((open) =>
        open || !button.current ? null : toAnchor(button.current.getBoundingClientRect()),
      ),
    close: () => setAnchor(null),
  }
}

function ZoneList({ zone, onPick }: { zone: string; onPick: (zone: string) => void }) {
  const [query, setQuery] = useState('')
  const rows = useMemo(() => {
    const now = new Date()
    return timeZones().map((key) => ({ key, label: zoneRow(key, now) }))
  }, [])
  const term = query.trim().toLowerCase()
  const shown = term
    ? rows.filter((row) => `${row.label} ${row.key}`.toLowerCase().includes(term))
    : rows
  // The panel keeps the height it opened at while the search narrows the
  // list. Opened above its button, a shrinking panel would pull away from it
  // on every letter (the user's report, 29 Dec).
  const box = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | undefined>()
  useLayoutEffect(() => {
    const panel = box.current?.firstElementChild
    if (panel instanceof HTMLElement) setHeight(panel.offsetHeight)
  }, [])
  return (
    <div ref={box} className="contents">
      <FloatingInput
        width={336}
        maxHeight={304}
        style={height ? { minHeight: height } : undefined}
        // Not in Figma: over 400 zones need a search.
        search={
          <FloatingInputSearch
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search…"
            aria-label="Search time zones"
            autoFocus
          />
        }
        listProps={{ 'aria-label': 'Time zones' }}
      >
        <FloatingInputSection>
          {shown.map((row) => (
            <ListItemSelected
              key={row.key}
              withIcon={false}
              mainText={row.label}
              selected={row.key === zone}
              onClick={() => onPick(row.key)}
            />
          ))}
          {shown.length === 0 ? (
            <ListItemDefault withIcon={false} mainText="No matches" disabled />
          ) : null}
        </FloatingInputSection>
      </FloatingInput>
    </div>
  )
}

/** "London (GMT+01:00)" and the list it opens (Figma 12289:172821, 12289:174507). */
function ZonePicker({
  zone,
  at,
  onChange,
}: {
  zone: string
  /** The offset changes over the year, so it's read on the day of the event. */
  at?: Date
  onChange: (zone: string) => void
}): ReactElement {
  const { button, anchor, toggle, close } = useAnchor<HTMLButtonElement>()
  return (
    <>
      <TextButton
        ref={button}
        size="lg"
        wrapped
        underline="never"
        className="aria-expanded:bg-bg-transparent-light aria-expanded:text-text-primary"
        iconRight={<DashboardIcon name="chev-down-solid" size={12} />}
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        aria-label={`Time zone: ${zoneLabel(zone, at)}`}
        onClick={toggle}
      >
        {zoneLabel(zone, at)}
      </TextButton>
      {anchor ? (
        <Floating
          anchor={anchor}
          place={(size) => underOrOver(anchor, size)}
          onClose={close}
          focusFirstItem={false}
          inside={[button]}
          returnFocus={() => button.current}
        >
          <ZoneList
            zone={zone}
            onPick={(next) => {
              onChange(next)
              close()
            }}
          />
        </Floating>
      ) : null}
    </>
  )
}

/** Google Meet, Microsoft Teams, or a link icon for a custom one. */
function ProviderLogo({ provider }: { provider: MeetingProvider }): ReactElement {
  if (provider === 'custom') return <DashboardIcon name="link-solid" size={14} />
  const file = provider === 'google_meet' ? 'google-meet' : 'microsoft-teams'
  return (
    // A 16px static file: next/image would add nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/dashboard/logos/${file}.svg`} alt="" className="size-[16px] object-contain" />
  )
}

/** The call provider: a 200px row and a 244px list (Figma 12289:179955). */
function ProviderPicker({
  provider,
  only,
  onChange,
}: {
  provider: MeetingProvider
  /** Which can be picked; all three by default. */
  only?: ReadonlyArray<MeetingProvider>
  onChange: (provider: MeetingProvider) => void
}): ReactElement {
  const { button, anchor, toggle, close } = useAnchor<HTMLElement>()
  const options = PROVIDERS.filter((item) => !only || only.includes(item.key))
  return (
    <>
      <ListItemDefault
        ref={button as RefObject<HTMLLIElement | HTMLButtonElement | null>}
        as="button"
        expanded={anchor !== null}
        className="w-[200px]!"
        mainText={providerLabel(provider)}
        icon={<ProviderLogo provider={provider} />}
        imageIcon={provider !== 'custom'}
        trailingVisual={
          <span className="inline-flex text-text-secondary">
            <DashboardIcon name="chevron-down-outline" size={14} />
          </span>
        }
        onClick={toggle}
      />
      {anchor ? (
        <Floating
          anchor={anchor}
          place={(size) => underOrOver(anchor, size, 2)}
          onClose={close}
          inside={[button]}
          returnFocus={() => button.current}
        >
          <FloatingInput width={244} listProps={{ 'aria-label': 'Call provider' }}>
            <FloatingInputSection>
              {options.map((item) => (
                <ListItemSelected
                  key={item.key}
                  mainText={item.label}
                  icon={<ProviderLogo provider={item.key} />}
                  imageIcon={item.key !== 'custom'}
                  selected={item.key === provider}
                  onClick={() => {
                    onChange(item.key)
                    close()
                  }}
                />
              ))}
            </FloatingInputSection>
          </FloatingInput>
        </Floating>
      ) : null}
    </>
  )
}

export { ProviderPicker, ZonePicker, underOrOver, useAnchor }
