// Skeleton as Figma draws it. Figma has no Skeleton component: the loading
// bar lives inside other components' loading states. Read 28 Nov 2026.

/** Where the bar appears in Figma. */
const SKELETON_FIGMA_NODES = {
  /** Side-bar/Item, State=loading, Open Sidebar=Yes (Components page). */
  sidebarItemOpen: '5958:70244',
  /** Side-bar/Item, State=loading, Open Sidebar=No (Components page). */
  sidebarItemCollapsed: '7746:274350',
  /** Navigation/Section Label, State=⏳Loading... ("Components work shop" page). */
  sectionLabel: '3091:34305',
} as const

/**
 * The bar: 4px corners and a linear gradient from left to right, from
 * bg/gradient/transparent-light (black 6%, white 8% in dark) to
 * bg/gradient/transparent-lighter (black 2%, white 3% in dark). No stroke, no
 * shadow and no opacity. Figma's bar is still; the shimmer below is code only.
 * Figma oddity, kept out: the Section Label bar uses the same colours as raw
 * values, not the tokens, so it wouldn't switch in dark mode. Code uses the
 * tokens everywhere.
 */
const SKELETON = {
  radius: 4,
  direction: 'to right',
  from: 'bg-gradient-transparent-light',
  to: 'bg-gradient-transparent-lighter',
} as const

/**
 * Not in Figma (decided 28 Nov 2026): a soft highlight sweeps across the bar,
 * left to right, as on the loading Chip. It's a band of bg/transparent/light
 * (black 4%, white 6% in dark) fading out to each side, moved with a
 * transform only, over 1.4s, ease-in-out, on a loop. Hidden with reduced
 * motion, and off where the bar never resolves (the sign-up preview).
 */
const SKELETON_SHIMMER = {
  animation: 'animate-shimmer',
  via: 'bg-transparent-light',
  durationMs: 1400,
  easing: 'ease-in-out',
  reducedMotion: 'motion-reduce:hidden',
} as const

/**
 * Side-bar/Item's loading row: 27px tall, 7px corners, padding 5px top and
 * bottom and 8px each side, so the bar is 17px tall. Open, it fills the row;
 * collapsed, the bar is 13px. Not in Figma, whose collapsed row is 29px: it
 * matches the rail's 33px items, 10px each side (sidebar.figma.ts).
 */
const SKELETON_SIDEBAR_ITEM = {
  height: 27,
  radius: 7,
  paddingY: 5,
  paddingX: 8,
  bar: { height: 17, collapsedWidth: 13 },
  collapsedWidth: 33,
  collapsedPaddingX: 10,
} as const

/** Navigation/Section Label's loading row: a 48 × 13 bar, 4px in from the left of a 28px row. */
const SKELETON_SECTION_LABEL = {
  height: 28,
  paddingLeft: 4,
  bar: { width: 48, height: 13 },
} as const

export {
  SKELETON,
  SKELETON_FIGMA_NODES,
  SKELETON_SECTION_LABEL,
  SKELETON_SHIMMER,
  SKELETON_SIDEBAR_ITEM,
}
