/**
 * How a menu, picker or popover comes in. Not in Figma, which draws them open:
 * it grows a little out of its trigger and fades in, as the event menu and the
 * selection list do, and goes at once. They're transitions, so nothing waits
 * for one to finish. With reduced motion it only fades. At rest there is no
 * scale, which would otherwise tie `fixed` parts inside to the panel.
 */
const FADE = 'duration-150 ease-out-strong starting:opacity-0'

/** Give it a transform origin at the trigger. */
const MENU_ENTER = `transition-[opacity,scale] ${FADE} motion-safe:starting:scale-[0.97]`

/**
 * Only the fade: for a panel measured on screen as soon as it's open, to place
 * a side list. Measured while it grows, the list would land a few pixels off.
 */
const MENU_ENTER_FADE = `transition-opacity ${FADE}`

/** For a menu right after its trigger in the page: opened with a key, it's there at once. */
const MENU_KEY_INSTANT = '[:focus-visible+&]:transition-none'

export { MENU_ENTER, MENU_ENTER_FADE, MENU_KEY_INSTANT }
