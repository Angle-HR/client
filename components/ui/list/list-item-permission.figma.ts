// List item / Permission, copied from Figma (Open HR): node 9126:476057,
// 5 variants (Team member ? Yes / No × Type Active / Invited / Declined;
// No has no Active). Tests check list-item-permission.tsx against this.

/**
 * A 32px row with 10px corners and no fill: the person on the left, the
 * action button on the right, 2px apart at the least. The person's parts sit
 * 4px apart.
 */
const PERMISSION_LAYOUT = {
  height: 32,
  radius: 10,
  gap: 2,
  itemGap: 4,
  /** Team member: a 20px circular image avatar, 4px from the name. */
  avatar: { size: 20, gap: 4 },
  /** Not a team member: avatar/Icon or avatar container, icon/user-circle Solid 20px in text/Tetiary. */
  icon: { name: 'user-circle-solid', size: 20, colour: 'text-tertiary' },
} as const

/** The name: Inter/Body/S/Medium (13px) in text/primary. */
const PERMISSION_NAME = {
  utility: 'text-body-s',
  weight: 'font-medium',
  colour: 'text-primary',
} as const

/** The email: 🟧 Chips, Fill transparent, not removable, no icon (13px Regular in text/Secondary). */
const PERMISSION_EMAIL = {
  /** Not in Figma: without a name the chip moves left by its 4px text inset. */
  alignOffset: 4,
  fill: 'transparent',
  removable: false,
  withIcon: false,
  tone: 'secondary',
} as const

/** The status: 🏷️ Tags xSmall, medium weight, not removable. Active has none. */
const PERMISSION_STATUS = {
  active: null,
  invited: { label: 'Invited', color: 'teal' },
  declined: { label: 'Declined', color: 'red' },
} as const

/** The action: Button Tertiary, Default accent, 24px, with chevron-down Solid 14px after the label. */
const PERMISSION_ACTION = {
  variant: 'tertiary',
  accent: 'default',
  size: 'sm',
  icon: 'chevron-down-solid',
  /** Figma's labels: "Manage", and "Options" on a declined invite. */
  labels: { default: 'Manage', declinedInvite: 'Options' },
} as const

/*
 * Figma oddities, kept:
 * - The row has no hover state and no fill; only the button reacts.
 *
 * Not in Figma, kept in code:
 * - Long names and emails truncate with an ellipsis; the button never shrinks.
 * - Without a name, the email chip moves 4px left so its text lines up with the
 *   names above (Figma's chip pads its text 4px in). Asked for 2026-12-08.
 */

export {
  PERMISSION_ACTION,
  PERMISSION_EMAIL,
  PERMISSION_LAYOUT,
  PERMISSION_NAME,
  PERMISSION_STATUS,
}
