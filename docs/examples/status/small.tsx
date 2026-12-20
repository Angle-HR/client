import { Status } from '@/components/ui/status'

// Small, from Figma's email templates: an address that won't send, and a
// message's progress with the icons the design swaps in.
export default function StatusSmall() {
  return (
    <div className="flex flex-col items-start gap-[7px]">
      <Status status="error" size="small">
        Invalid email address
      </Status>
      <Status status="neutral" size="small" icon="spinner-dual-solid">
        Sending
      </Status>
      <Status status="neutral" size="small" icon="check-circle-solid">
        Delivered
      </Status>
    </div>
  )
}
