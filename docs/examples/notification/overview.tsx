import { Notification } from '@/components/ui/notification'

export default function NotificationOverview() {
  return (
    <div className="flex items-center gap-[16px]">
      <Notification size="small" />
      <Notification size="medium" />
      <Notification size="large" />
      <Notification size="xlarge" />
      <Notification withText size="xlarge" count={12} />
      <Notification withText plainText size="xlarge" count={12} />
      <Notification size="large" color="grey" />
    </div>
  )
}
