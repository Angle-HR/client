import { Avatar, AvatarPair } from '@/components/ui/avatar'

export default function AvatarPairExample() {
  return (
    <div className="flex flex-wrap items-center gap-12">
      <AvatarPair
        primary={<Avatar size={44} text="L" colour="orange" />}
        secondary={
          <Avatar
            size={16}
            type="image-border"
            circular={false}
            src="/dashboard/avatars/alice.png"
            alt="Alice"
          />
        }
      />
      <AvatarPair
        primary={<Avatar size={44} text="AT" colour="green" />}
        secondary={<Avatar size={16} type="country" countryCode="NG" />}
      />
    </div>
  )
}
