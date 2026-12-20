'use client'

import { Avatar, UserChip } from '@/components/ui/avatar'

export default function UserChipOverview() {
  const avatar = (
    <Avatar size={24} circular type="image-border" src="/dashboard/avatars/alice.png" alt="" />
  )
  return (
    <div className="flex flex-col items-start gap-[24px]">
      <UserChip name="Alice" subText="Development" avatar={avatar} onClick={() => {}} />
      <UserChip
        name="Alice"
        subText="Development"
        avatar={avatar}
        order="horizontal"
        onClick={() => {}}
      />
    </div>
  )
}
