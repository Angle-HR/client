// Every Icon or avatar container variant in Figma (avatar-icon.figma.ts), each
// the real component with Figma's own content: the ellipsis icon, and a
// square green "L" avatar.
import { Avatar, AvatarIcon, type AvatarIconSize, type AvatarSize } from '@/components/ui/avatar'
import { AVATAR_ICON_SIZES } from '@/components/ui/avatar/avatar-icon.figma'
import { MaskIcon } from '@/components/ui/icons'

import { StateTable } from './state-table'

const sizes: AvatarIconSize[] = ['xxs', 'xs', 'sm', 'md', 'lg']

function cells(type: 'icon' | 'avatar', wrapped: boolean) {
  return sizes.map((size) => {
    const content = AVATAR_ICON_SIZES[type][size].content
    return (
      <AvatarIcon key={size} type={type} size={size} wrapped={wrapped}>
        {type === 'icon' ? (
          <MaskIcon src="/dashboard/icons/ellipsis-horizontal-solid.svg" size={content} />
        ) : (
          <Avatar size={content as AvatarSize} circular={false} text="L" colour="green" />
        )}
      </AvatarIcon>
    )
  })
}

function AvatarIconStates() {
  return (
    <StateTable
      columns={['XX-Small', 'X-Small', 'Small', 'Medium', 'Large']}
      rows={[
        { label: 'Icon', cells: cells('icon', false) },
        { label: 'Icon, wrapped', cells: cells('icon', true) },
        { label: 'Avatar', cells: cells('avatar', false), divider: true },
        { label: 'Avatar, wrapped', cells: cells('avatar', true) },
      ]}
      caption={<>Each with Figma&rsquo;s own content: the ellipsis icon, and a square avatar.</>}
    />
  )
}

export { AvatarIconStates }
