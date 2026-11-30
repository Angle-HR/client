// Icon or avatar container against Figma (avatar-icon.figma.ts, 1085:25568):
// all 20 variants' boxes, padding, corners, fill and icon colour.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AvatarIcon } from '../avatar/avatar-icon'
import {
  AVATAR_ICON_COLOURS,
  AVATAR_ICON_LOOK,
  AVATAR_ICON_SIZE_NAMES,
  AVATAR_ICON_SIZES,
  type AvatarIconSize,
  type AvatarIconType,
} from '../avatar/avatar-icon.figma'

const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
const tokens = readFileSync(join(process.cwd(), 'styles/design-system/tokens.css'), 'utf8')
const classes = (el: Element | null) =>
  (el?.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)

/** The radius utility for a corner size, as globals.css names them. */
const radius = (px: number) => (px <= 4 ? `rounded-xs-${px}` : `rounded-sm-${px}`)

const types = Object.keys(AVATAR_ICON_SIZES) as AvatarIconType[]
const sizes = Object.keys(AVATAR_ICON_SIZE_NAMES) as AvatarIconSize[]
const variants = types.flatMap((type) => sizes.map((size) => [type, size] as const))

function draw(type: AvatarIconType, size: AvatarIconSize, wrapped: boolean) {
  const { container } = render(
    <AvatarIcon type={type} size={size} wrapped={wrapped}>
      <i data-testid="content" />
    </AvatarIcon>,
  )
  const outer = container.firstElementChild!
  return { outer, inner: outer.firstElementChild! }
}

describe('Icon or avatar container matches Figma (1085:25568)', () => {
  it('covers both types at all 5 sizes, each wrapped and not: Figma’s 20. The default is Icon, XX-Small, unwrapped', () => {
    expect(variants).toHaveLength(10)
    const { container } = render(
      <AvatarIcon>
        <i />
      </AvatarIcon>,
    )
    const outer = container.firstElementChild!
    expect(outer.getAttribute('data-size')).toBe('xxs')
    expect(outer.getAttribute('data-type')).toBe('icon')
    expect(classes(outer)).not.toContain(`bg-${AVATAR_ICON_LOOK.fill}`)
  })

  it.each(variants)(
    '%s, %s, wrapped: content plus even padding, its corners, on the faint fill',
    (type, size) => {
      const spec = AVATAR_ICON_SIZES[type][size]
      const { outer, inner } = draw(type, size, true)
      const { padding, radius: r, size: box } = spec.wrapped
      // Figma's square is the content plus the padding on both sides.
      expect(spec.content + 2 * padding).toBe(box)
      expect(classes(outer)).toEqual(
        expect.arrayContaining([
          'inline-flex',
          'items-center',
          'justify-center',
          `p-[${padding}px]`,
          radius(r),
          `bg-${AVATAR_ICON_LOOK.fill}`,
          'overflow-hidden',
        ]),
      )
      expect(classes(inner)).toContain(`size-[${spec.content}px]`)
      // No stroke, shadow or opacity in Figma.
      expect(classes(outer).some((c) => /^(border|shadow|ring|outline|opacity)/.test(c))).toBe(
        false,
      )
    },
  )

  it.each(variants)('%s, %s, unwrapped: the bare content box', (type, size) => {
    const spec = AVATAR_ICON_SIZES[type][size]
    const { outer, inner } = draw(type, size, false)
    expect(classes(outer)).toContain(`size-[${spec.box ?? spec.content}px]`)
    expect(classes(inner)).toContain(`size-[${spec.content}px]`)
    expect(classes(outer).some((c) => /^(bg-|rounded|p-|overflow)/.test(c))).toBe(false)
  })

  it('Icon, X-Small unwrapped is a 12px box with the 13px icon centred over its edges', () => {
    const { outer, inner } = draw('icon', 'xs', false)
    expect(classes(outer)).toEqual(
      expect.arrayContaining(['size-[12px]', 'justify-center', 'items-center']),
    )
    expect(classes(inner)).toEqual(expect.arrayContaining(['size-[13px]', 'shrink-0']))
  })

  it.each([true, false])(
    'the icon is text/Tetiary (wrapped %s); an avatar keeps its own colours',
    (wrapped) => {
      expect(classes(draw('icon', 'sm', wrapped).outer)).toContain(`text-${AVATAR_ICON_LOOK.icon}`)
      expect(classes(draw('avatar', 'sm', wrapped).outer).some((c) => c.startsWith('text-'))).toBe(
        false,
      )
    },
  )

  it('every token exists', () => {
    for (const token of Object.keys(AVATAR_ICON_COLOURS)) {
      expect(tokens).toContain(`--${token}:`)
      expect(globals).toContain(`--color-${token}:`)
    }
    for (const r of new Set(
      types.flatMap((t) => sizes.map((s) => AVATAR_ICON_SIZES[t][s].wrapped.radius)),
    ))
      expect(globals).toContain(`--${radius(r).replace('rounded-', 'radius-')}:`)
  })
})
