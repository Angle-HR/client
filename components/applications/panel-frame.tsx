import { Overlay } from '@/components/ui/sidebar/overlay'

import type { ReactElement, ReactNode } from 'react'

/** How long the panel takes to leave; it stays mounted for that long. */
const PANEL_LEAVE_MS = 200

interface PanelFrameProps {
  /** False while it slides out, before it's unmounted (usePresence with PANEL_LEAVE_MS). */
  open: boolean
  /** Fills the window: Figma's "Zoom, fullview" button. */
  full?: boolean
  /** Already there as it's drawn: it takes the place of another panel. */
  still?: boolean
  onClose: () => void
  children: ReactNode
}

/**
 * The side panel's place on the page: Figma's overlay and the 910px panel at
 * the right edge. Not in Figma, which has no motion here (the user's call, 22
 * Dec): the panel slides in from that edge over 300ms and back out over 200ms,
 * and the overlay fades with it. They're transitions, so opening it again
 * while it leaves turns it round from where it is. With reduced motion it
 * only fades.
 *
 * Full view isn't drawn in Figma (the user's call, 22 Dec): the same panel, as
 * wide as the window. Its
 * left edge moves out and back over 300ms. That animates the width, since
 * scaling would squash the text; what's inside keeps its 910px column, so the
 * column only slides and doesn't wrap again. Reduced motion skips it.
 *
 * The frame stays while its contents change, so walking from one candidate to
 * the next moves nothing. At rest it has no transform, which would otherwise
 * tie `fixed` parts inside it to the panel.
 */
function PanelFrame({
  open,
  full = false,
  still = false,
  onClose,
  children,
}: PanelFrameProps): ReactElement {
  return (
    <>
      <Overlay
        onClick={onClose}
        className={`ease-drawer ${open ? `duration-300 ${still ? '' : 'starting:opacity-0'}` : 'pointer-events-none opacity-0 duration-200'}`}
      />
      <div
        // Leaving, it takes no clicks, keys or focus: the page is already back.
        inert={!open}
        className={`fixed inset-y-0 right-0 z-50 flex ${full ? 'w-full' : 'w-[min(910px,100%)]'} transition-[translate,opacity,width] ease-drawer motion-reduce:transition-opacity ${
          open
            ? `duration-300 ${still ? '' : 'motion-safe:starting:[translate:100%] motion-reduce:starting:opacity-0'}`
            : 'duration-200 motion-safe:[translate:100%] motion-reduce:opacity-0'
        }`}
      >
        {children}
      </div>
    </>
  )
}

export { PANEL_LEAVE_MS, PanelFrame }
export type { PanelFrameProps }
