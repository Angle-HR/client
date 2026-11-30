import { Avatar, AvatarIcon } from '@/components/ui/avatar'
import { MaskIcon } from '@/components/ui/icons'

export default function IconContainerOverview() {
  return (
    <div className="flex flex-col gap-[12px] text-body-s text-text-secondary">
      <span className="flex items-center gap-[8px]">
        <AvatarIcon size="sm" wrapped aria-hidden="true">
          <MaskIcon src="/dashboard/icons/briefcase-outline.svg" size={14} />
        </AvatarIcon>
        Senior Product Designer
      </span>
      <span className="flex items-center gap-[8px]">
        <AvatarIcon type="avatar" size="md" wrapped>
          <Avatar size={20} circular={false} text="AL" colour="blue" aria-hidden />
        </AvatarIcon>
        Ada Lovelace
      </span>
      <span className="flex items-center gap-[8px]">
        <AvatarIcon type="avatar" size="sm">
          <Avatar size={16} circular={false} text="A" colour="purple" aria-hidden />
        </AvatarIcon>
        Angle
      </span>
    </div>
  )
}
