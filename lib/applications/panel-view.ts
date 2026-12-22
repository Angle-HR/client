/**
 * How the candidate panel was left (its tab, and full view), so it's the same from one
 * candidate to the next and when somebody comes back. Kept for this browser
 * tab's visit (sessionStorage): a new visit starts on Overview again.
 */
type PanelTab = 'overview' | 'communications' | 'notes' | 'activity'
type CommsTab = 'emails' | 'events' | 'offers'

interface PanelView {
  tab: PanelTab
  /** The tab inside Communications. */
  comms: CommsTab
  /** Filling the window. */
  full: boolean
}

const KEY = 'openhr.candidate-panel'
const START: PanelView = { tab: 'overview', comms: 'emails', full: false }
const TABS: ReadonlyArray<unknown> = ['overview', 'communications', 'notes', 'activity']
const COMMS: ReadonlyArray<unknown> = ['emails', 'events', 'offers']

function readPanelView(): PanelView {
  try {
    const kept = JSON.parse(window.sessionStorage.getItem(KEY) ?? '{}') as Partial<PanelView> | null
    return {
      tab: TABS.includes(kept?.tab) ? (kept?.tab as PanelTab) : START.tab,
      comms: COMMS.includes(kept?.comms) ? (kept?.comms as CommsTab) : START.comms,
      full: kept?.full === true,
    }
  } catch {
    return START
  }
}

function keepPanelView(change: Partial<PanelView>): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ ...readPanelView(), ...change }))
  } catch {
    // Storage is off or full: the panel just starts on Overview.
  }
}

export { keepPanelView, readPanelView }
export type { CommsTab, PanelTab, PanelView }
