import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Avatar } from '../avatar/avatar'
import { AvatarPair } from '../avatar/avatar-pair'
import { AVATAR_PAIR } from '../avatar/avatar-pair.figma'

function parts() {
  const { container } = render(
    <AvatarPair
      primary={<Avatar size={44} text="L" colour="orange" />}
      secondary={<Avatar size={16} type="image-border" circular={false} src="/a.png" alt="" />}
    />,
  )
  const root = container.firstElementChild as HTMLElement
  const [big, small] = [...root.children] as HTMLElement[]
  return { root, big: big!, small: small! }
}

describe('AvatarPair matches Figma (707:47814)', () => {
  it('holds the big avatar in a 44px box', () => {
    const { root, big } = parts()
    expect(root.className.split(' ')).toContain('relative')
    expect(big.className.split(' ')).toContain(`size-[${AVATAR_PAIR.primarySize}px]`)
  })

  it('hangs the 16px avatar 2px past the bottom-right corner', () => {
    const { small } = parts()
    const classes = small.className.split(' ')
    expect(classes).toContain('absolute')
    expect(classes).toContain(`size-[${AVATAR_PAIR.secondarySize}px]`)
    expect(classes).toContain(`-right-[${AVATAR_PAIR.overhang}px]`)
    expect(classes).toContain(`-bottom-[${AVATAR_PAIR.overhang}px]`)
  })

  it('draws nothing around the small avatar', () => {
    const { small } = parts()
    expect(small.className).not.toMatch(/ring|outline|border|shadow|rounded/)
  })
})
