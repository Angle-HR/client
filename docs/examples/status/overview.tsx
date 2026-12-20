import { Status } from '@/components/ui/status'

// Figma's five statuses, Medium. The candidate profile's "Authorized to work"
// is the Success one.
export default function StatusOverview() {
  return (
    <div className="flex flex-col items-start gap-[12px]">
      <Status status="success">Authorized to work</Status>
      <Status status="warning">Not Compliant</Status>
      <Status status="error">Company account is still unverified</Status>
      <Status status="info">Status</Status>
      <Status status="neutral">Status</Status>
    </div>
  )
}
