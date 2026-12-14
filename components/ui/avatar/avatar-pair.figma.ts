// Avatar pair, copied from Figma (Open HR › avatar/avatar-pair, node
// 707:47814; one component, no variants). Tests check avatar-pair.tsx
// against this.

/**
 * A 44px round avatar with a 16px avatar on its bottom-right corner. The
 * small one's top-left is at 30,30, so it hangs 2px outside the 44px box on
 * the right and bottom. Nothing is drawn around it: no ring, stroke, shadow
 * or cut-out. Each avatar keeps its own fill and 0.5px edge.
 */
const AVATAR_PAIR = {
  primarySize: 44,
  secondarySize: 16,
  /** How far the small avatar hangs past the big one's edge, right and bottom. */
  overhang: 2,
} as const

/*
 * Figma's example: the big avatar is a circular Text avatar in Orange ("L"),
 * the small one a square Image avatar with a border (4px corners), like a
 * company logo next to a person.
 *
 * Not in Figma: the code takes any two avatars, so the small one can be
 * round, initials or a flag.
 */

export { AVATAR_PAIR }
