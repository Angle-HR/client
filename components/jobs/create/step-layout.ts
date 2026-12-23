/**
 * Where every job creation step starts: centred from 1240px wide, at the left
 * below that (not in Figma, whose 1280px frame starts the form at the left).
 *
 * Worked out on Job details, whose form and tips show from 40px to 983px in,
 * 943px, so the column's left edge sits at (width - 943px) / 2 - 40px =
 * (width - 1023px) / 2, never below 0. The application form and its phone are
 * 978px, and Permissions and Publish have nothing beside them, but all use the
 * same edge, so the page doesn't shift from one step to the next. In rem
 * (1023px = 63.9375rem), so from 1600px wide it grows with the text
 * (globals.css, "Wide screens").
 */
const CENTRED_STEP = 'min-[1240px]:ml-[max(0px,calc((100%_-_63.9375rem)/2))]'

export { CENTRED_STEP }
