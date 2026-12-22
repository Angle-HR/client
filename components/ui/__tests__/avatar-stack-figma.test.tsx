import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AvatarStack, avatarStackCut } from '../avatar/avatar-stack'
import { AVATAR_STACK_OVERLAP, type StackDensity } from '../avatar/avatar-stack.figma'
import { AVATAR_RADIUS, AVATAR_SIZES } from '../avatar/avatar.figma'

const faces = (n: number) => Array.from({ length: n }, (_, i) => <span key={i} data-face={i} />)

function slots(container: HTMLElement) {
  return [...(container.firstElementChild as HTMLElement).children] as HTMLElement[]
}

describe('AvatarStack matches Figma (709:48349)', () => {
  const densities: StackDensity[] = ['standard', 'tight']

  for (const density of densities) {
    for (const size of AVATAR_SIZES) {
      it(`${density} ${size}px overlaps by ${AVATAR_STACK_OVERLAP[density][size]}px`, () => {
        const { container } = render(
          <AvatarStack size={size} density={density} maxVisible={3}>
            {faces(5)}
          </AvatarStack>,
        )
        const [first, ...rest] = slots(container)
        const ml = `-ml-[${AVATAR_STACK_OVERLAP[density][size]}px]`
        expect(first!.className).not.toMatch(/-ml-/)
        for (const slot of rest) expect(slot.className.split(' ')).toContain(ml)
      })
    }
  }

  it('draws no ring or cut-out around the faces', () => {
    const { container } = render(<AvatarStack maxVisible={2}>{faces(4)}</AvatarStack>)
    for (const slot of slots(container)) expect(slot.className).not.toMatch(/ring|outline|border/)
  })

  it('the more tile is a circular grey Icon avatar at the stack size', () => {
    for (const size of AVATAR_SIZES) {
      const { container, unmount } = render(
        <AvatarStack size={size} maxVisible={2}>
          {faces(4)}
        </AvatarStack>,
      )
      const tile = container.querySelector('[data-avatar-stack-more]')!
      expect(tile.getAttribute('aria-label')).toBe('2 more')
      const avatar = tile.firstElementChild as HTMLElement
      expect(avatar.className).toContain(`size-[${size}px]`)
      expect(avatar.className).toContain('rounded-full')
      const fill = avatar.firstElementChild as HTMLElement
      expect(fill.className).toContain('bg-bg-avatar-grey')
      expect(fill.className).toContain('text-text-avatar-grey')
      unmount()
    }
  })

  it('with the more tile, later faces sit on top and the tile is topmost', () => {
    const { container } = render(<AvatarStack maxVisible={3}>{faces(5)}</AvatarStack>)
    const z = slots(container).map((s) => Number(s.style.zIndex))
    expect(z).toEqual([1, 2, 3, 4])
  })

  it('without the more tile, the first face is on top', () => {
    const { container } = render(<AvatarStack maxVisible={4}>{faces(4)}</AvatarStack>)
    const z = slots(container).map((s) => Number(s.style.zIndex))
    expect(z).toEqual([4, 3, 2, 1])
  })

  it('showOverflow={false} hides the tile and keeps the first face on top', () => {
    const { container } = render(
      <AvatarStack maxVisible={2} showOverflow={false}>
        {faces(4)}
      </AvatarStack>,
    )
    expect(container.querySelector('[data-avatar-stack-more]')).toBeNull()
    expect(slots(container).map((s) => Number(s.style.zIndex))).toEqual([2, 1])
  })
})

describe('the cut where a face is overlapped (not in Figma)', () => {
  /** The SVG inside a square face's mask. */
  const svgOf = (mask: string) =>
    decodeURIComponent(/^url\("data:image\/svg\+xml,(.*)"\)$/.exec(mask)![1]!)

  it('is a circle for circular faces', () => {
    const cut = avatarStackCut(20, 'standard', 'right')
    expect(cut.maskImage).toMatch(/^radial-gradient\(circle at calc\(50% \+ 14px\) 50%/)
  })

  it("is the neighbour's rounded square, grown by the cut, for square faces", () => {
    for (const size of AVATAR_SIZES) {
      const cut = avatarStackCut(size, 'standard', 'right', false)
      const svg = svgOf(cut.maskImage)
      const step = size - AVATAR_STACK_OVERLAP.standard[size]
      const grow = Number(/A([\d.]+) /.exec(svg)![1]) - AVATAR_RADIUS[size]
      // The face's own box, less a hole starting where the next face does.
      expect(svg).toContain(`width="${size}" height="${size}"`)
      expect(svg).toContain(`fill-rule="evenodd"`)
      expect(svg).toContain(
        `d="M0 0H${size}V${size}H0ZM${step - grow + AVATAR_RADIUS[size] + grow} ${-grow}`,
      )
      // Corners of the avatar's radius plus the same growth as the edges.
      expect(grow).toBeGreaterThan(0)
      expect(svg).not.toContain('circle')
      expect(cut.maskSize).toBe('100% 100%')
      expect(cut.maskRepeat).toBe('no-repeat')
    }
  })

  it('cuts on the left when the face before covers this one', () => {
    const svg = svgOf(avatarStackCut(14, 'standard', 'left', false).maskImage)
    // 14px faces overlap by 4px: the face before ends 4px in, plus the 1px cut.
    expect(svg).toContain('d="M0 0H14V14H0ZM-6 -1H')
  })
})
