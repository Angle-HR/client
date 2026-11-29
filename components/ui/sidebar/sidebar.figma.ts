// Sidebar as Figma draws it: the "sidebar" section of the Components page,
// read 28 Nov 2026. Six component sets:
//   Side-bar/Item 3913:14767, Side-bar/Title 3935:37282,
//   Side-bar/Group Item 3941:38297, Side-bar/Company Selector/items 4048:67434,
//   Side-bar/Company Selector 4048:67662, Side-bar 7747:274577.
// The collapsed rail's hover label is "Tool tip" (9233:462982), Size=Small,
// Direction=Left.

/** Figma's prototype easings that aren't plain ease in/out. */
const SIDEBAR_EASE = {
  /** Group Item Close → Open, 50ms. */
  groupOpen: 'cubic-bezier(0.04,0.56,1,0.61)',
  /** Group Item Open → Close (the title's click in Side-bar), 100ms. */
  groupClose: 'cubic-bezier(0.95,-0.04,0.64,0.95)',
} as const

/**
 * The whole sidebar. Open: 220 wide, padding 12 top and bottom, 8 each side,
 * 8px between the nav, the CTA and the footer. Closed: 52 wide, 40px apart.
 * Inside the nav: the selector 24px above the items, groups 13px apart, and
 * 2px between items (also between the two top links).
 */
const SIDEBAR = {
  width: { open: 220, closed: 52 },
  paddingY: 12,
  paddingX: 8,
  gap: { open: 8, closed: 40 },
  selectorGap: 24,
  groupGap: 13,
  itemGap: 2,
  /** The open frame's CTA: Button, 24px small, Secondary, Default, hugging its label. */
  cta: { size: 'sm', variant: 'secondary', accent: 'default' },
} as const

/**
 * Side-bar/Item: 27px tall, 7px corners, padding 7 top and bottom and 8 each
 * side, 8px between parts. Open it fills the 204px column; closed it hugs to
 * 29px. A 13px icon, then the label in Body/S Medium (13/19.5), then a Tag 6px
 * after the label ("Show Tag", off in the mockups), then the notification.
 * Text and icon share one colour.
 */
const SIDEBAR_ITEM = {
  height: 27,
  radius: 7,
  paddingY: 7,
  paddingX: 8,
  gap: 8,
  tagGap: 6,
  icon: 13,
  collapsedWidth: 29,
  font: { size: 13, lineHeight: 19.5, weight: 'medium' },
  states: {
    rest: { bg: null, text: 'text-secondary' },
    hover: { bg: 'bg-transparent-lighter', text: 'text-primary' },
    /** Figma's "Click": the current page. */
    active: { bg: 'bg-transparent-light', text: 'text-primary' },
  },
  /**
   * Hover fades in over 50ms (ease in) and out over 50ms (ease out); Click is
   * 50ms ease in. Figma oddity, kept out: the loading row also turns into the
   * hover row on mouse enter.
   */
  motion: { durationMs: 50, enter: 'ease-figma-in', leave: 'ease-figma-out' },
  /**
   * Notifications, from the Side-bar frame. A count (Inbox) is the grey plain
   * Fira Code count, size xLarge. Unread with no count (Schedule) is the 4px
   * red dot, centred in a 14px box. Closed, both become the 4px red dot pinned
   * to the item's top-right corner.
   */
  notification: {
    count: { size: 'xlarge', color: 'grey', withText: true, plainText: true },
    dot: { size: 'small', color: 'red', box: 14 },
    collapsedDot: { size: 'small', color: 'red', top: 0, right: 0 },
  },
} as const

/**
 * The closed item's label on hover. Its shape is the "Union" drawn on the
 * Components page (11659:473530, 29 Nov 2026): the box and its arrow as one
 * outline, so the stroke runs round both with no line where they meet. The
 * box is 22px tall with 6px corners; the arrow, 5.69px deep, points left
 * from the 10px of straight edge between the two left corners and curves
 * into them. bg/black (#171717, #222 dark), a 0.5px inside stroke in
 * border/Transparent/light (black 4%, white 6% dark), mitred.
 * It sits 34px from the item's left and 2px down, padding 8 each side, Body/S
 * Medium in text/inverted-white, with the "general shadow" small of "Tool tip"
 * Size=Small, Direction=Left (9233:462982). It fades with the item's hover:
 * 50ms.
 * The "Tool tip" component itself is still a 21px box with a separate arrow
 * and no stroke; this follows the Union.
 */
const SIDEBAR_TOOLTIP = {
  offset: { left: 34, top: 2 },
  height: 22,
  radius: 6,
  paddingX: 8,
  bg: 'bg-black',
  text: 'text-inverted',
  stroke: { token: 'border-transparent-light', weight: 0.5, align: 'inside', join: 'miter' },
  /** Tool tip's two drop shadows, drawn round the whole shape. */
  shadow: ['0_2px_4px_#00000014', '0_0_4px_#00000005'],
  outline: {
    node: '11659:473530',
    /** How far the arrow reaches left of the box. */
    arrowWidth: 5.694,
    /**
     * Figma's path for the left end, from the bottom edge round the arrow to
     * the top edge. The box's right end is two 6px corners, placed by width.
     */
    left: 'H11.694C8.527 22 5.934 19.546 5.71 16.437C5.689 16.147 5.671 15.854 5.575 15.581C5.371 15.002 5.021 14.483 4.558 14.075L3.755 13.369C3.483 13.13 3.191 12.917 2.881 12.73L0 11 3.347 8.99 4.357 8.199C4.957 7.73 5.393 7.086 5.607 6.361C5.677 6.124 5.691 5.875 5.706 5.628C5.898 2.488 8.505 0 11.693 0',
  },
} as const

/**
 * The tooltip's outline for a box `boxWidth` wide (padding included): the
 * Union's left end, then straight edges to two 6px corners on the right.
 * In the SVG's own coordinates, which start at the arrow's tip.
 */
function sidebarTooltipOutline(boxWidth: number) {
  const { height: h, radius: r, outline } = SIDEBAR_TOOLTIP
  const right = Math.max(boxWidth, 2 * r) + outline.arrowWidth
  const x = (n: number) => Math.round(n * 1000) / 1000
  return `M11.693 0H${x(right - r)}A${r} ${r} 0 0 1 ${x(right)} ${r}V${h - r}A${r} ${r} 0 0 1 ${x(right - r)} ${h}${outline.left}Z`
}

/**
 * Side-bar/Title: a 28px row, 7px corners on hover only (the fill). Body/xS
 * Medium (12/19.2), padding 7 top and bottom and 8 each side, then a 10px
 * solid caret 4px after the text: chev-down when open, chev-right when closed
 * (the same glyph turned 90°). Hoverable=no is the label alone, no caret and
 * no hover. Hover: 50ms ease in, out 50ms ease out.
 * Figma oddity, kept out: Hoverable=no switches to the hoverable hover row on
 * mouse enter.
 */
const SIDEBAR_TITLE = {
  height: 28,
  radius: 7,
  paddingY: 7,
  paddingX: 8,
  gap: 4,
  caret: 10,
  font: { size: 12, lineHeight: 19.2, weight: 'medium' },
  states: {
    rest: { bg: null, text: 'text-secondary' },
    hover: { bg: 'bg-transparent-lighter', text: 'text-primary' },
  },
} as const

/**
 * Side-bar/Group Item: the title, then its items 2px apart, nothing between.
 * Open (from closed): 50ms on Figma's groupOpen curve. Closed (from open):
 * 100ms on groupClose. The caret turns with it. On the closed rail there's no
 * title and the items always show.
 */
const SIDEBAR_GROUP = {
  itemGap: 2,
  open: { durationMs: 50, easing: SIDEBAR_EASE.groupOpen },
  close: { durationMs: 100, easing: SIDEBAR_EASE.groupClose },
} as const

/**
 * Side-bar/Company Selector/items: 28px tall, 8px corners, padding 7 top and
 * bottom and 8 each side. The 14px square image avatar (with its border),
 * 8px, then the name in Body/S Semibold (text/primary, cap-trimmed, cut off
 * with an ellipsis) and a 10px outline chevron-down in text/Secondary 2px
 * after it. It hugs its content. Hover: bg/Transparent/lighter, 50ms ease in,
 * out 50ms ease out. Closed: the avatar alone, 30 × 28.
 * The name's 108px is what the 204px selector leaves beside its 34px toggle.
 */
const SIDEBAR_COMPANY_ITEM = {
  height: 28,
  radius: 8,
  paddingX: 8,
  gap: 8,
  nameGap: 2,
  avatar: 14,
  chevron: { size: 10, icon: 'chevron-down-outline', colour: 'text-secondary' },
  name: { weight: 'semibold', colour: 'text-primary', maxWidth: 108 },
  hover: 'bg-transparent-lighter',
  collapsedWidth: 30,
} as const

/**
 * Side-bar/Company Selector: the item, 12px, then the sidebar toggle in a
 * frame that fills the rest (padding 2 top and bottom, 3 each side, the button
 * at the right). Open the toggle is the 24px "light" Icon Button (text/Tetiary,
 * no fill on hover); closed it's the 24px Tetiary one, under the avatar.
 * The icon is the 14px outline sidebar-left.
 * The menu: Slots, 246 wide, 4px padding, bg/light, shadow Small, 12px
 * corners, 32px below the top. Rows are 32px List Items; the dividers are
 * Divider Padded and span the full row width (no side inset). Theme opens a
 * 202px flyout of List Item/Selected at x 241, 3px above its row; the Theme
 * row stays at Rest while it is open.
 * Motion: clicking the item opens the menu with a 50ms ease-in Smart animate,
 * fading in from 5px higher (27 → 32); a second click closes it the same way.
 * The flyout closes the same way towards x 221, 11px higher; Figma doesn't
 * prototype it opening, so code plays that in reverse.
 */
const SIDEBAR_COMPANY_SELECTOR = {
  gap: 12,
  toggle: {
    paddingY: 2,
    paddingX: 3,
    size: 'sm',
    variant: { open: 'light', closed: 'tertiary' },
    icon: 'sidebar-left',
  },
  menu: { width: 246, top: 32, shadow: 'small', radius: 12, from: { y: -5 } },
  flyout: { width: 202, left: 241, offsetTop: -3, from: { x: -20, y: -11 } },
  divider: { padded: true, insetX: 0 },
  motion: { durationMs: 50, easing: 'ease-figma-in' },
} as const

/**
 * Not in Figma, kept in code: Escape and an outside click close the menu, the
 * rail's labels come from aria-label, closed groups leave the tab order, and
 * reduced motion turns the group and menu motion off.
 * Figma oddities, kept out: the Help row is a plain frame (Regular text, no
 * hover); code uses Side-bar/Item so it behaves like the rows above it. In
 * the "Clicked" state the toggle shows its hover look while the menu is open.
 */
const SIDEBAR_NOT_IN_FIGMA = null

export {
  SIDEBAR,
  SIDEBAR_COMPANY_ITEM,
  SIDEBAR_COMPANY_SELECTOR,
  SIDEBAR_EASE,
  SIDEBAR_GROUP,
  SIDEBAR_ITEM,
  SIDEBAR_NOT_IN_FIGMA,
  SIDEBAR_TITLE,
  SIDEBAR_TOOLTIP,
  sidebarTooltipOutline,
}
