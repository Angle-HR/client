'use client'

import { Avatar } from '@/components/ui/avatar'
import { ListItemPermission } from '@/components/ui/list'

export default function ListItemPermissionOverview() {
  const avatar = (
    <Avatar size={20} circular type="image-border" src="/dashboard/avatars/alice.png" alt="" />
  )
  return (
    <div className="flex w-[560px] max-w-full flex-col">
      <ListItemPermission name="Alice Okafor" email="alice@openhr.com" avatar={avatar} />
      <ListItemPermission
        name="Alice Okafor"
        email="alice@openhr.com"
        avatar={avatar}
        status="invited"
      />
      <ListItemPermission
        name="Alice Okafor"
        email="alice@openhr.com"
        avatar={avatar}
        status="declined"
      />
      <ListItemPermission email="tunde@openhr.com" status="invited" />
      <ListItemPermission email="tunde@openhr.com" status="declined" />
    </div>
  )
}
