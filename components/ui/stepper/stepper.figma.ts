/**
 * Figma's StepperItem (5395:54764, on "Job creation Flow Ready for Dev"), laid
 * out in a stepper-wrapper. It draws the job creation trail ("Jobs › Job
 * details › …", 8973:613907) and the candidates page bar ("Candidates ›
 * Marketing Specialist (32)", 10670:729527).
 *
 * Properties: ✏️ Text, show Chevron, active/completed (yes | no).
 */

const STEPPER_LAYOUT = {
  /** stepper-wrapper: 8px each side, items edge to edge. */
  wrapperPadding: 8,
  /** Each item: 10px before its text, nothing after it but the chevron. */
  itemPaddingLeft: 10,
  /** The chevron's frame: 21px wide, the "›" 8px in from each side. */
  chevronSlot: 21,
  text: { style: 'Inter Regular', fontSize: 12, lineHeight: 19.2, utility: 'text-body-xs' },
} as const

/** The text and chevron colours of each variant. */
const STEPPER_COLOURS = {
  completed: { text: 'text/primary', chevron: 'text/Secondary' },
  notCompleted: { text: 'text/Tetiary', chevron: 'text/Tetiary' },
} as const

/**
 * Not in Figma, kept in code:
 * - A step with somewhere to go is a link. Hovering one that isn't completed
 *   turns it to text/primary over 100ms. No underline: Figma has none.
 * - The open step is marked `aria-current`.
 * - When the trail doesn't fit, it scrolls sideways (no bar), keeps the open
 *   step in view and fades at its right edge, instead of wrapping.
 */

export { STEPPER_COLOURS, STEPPER_LAYOUT }
