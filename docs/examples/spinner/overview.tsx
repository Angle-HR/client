import { DualSpinner, RingSpinner } from '@/components/ui/icons'

// The dual spinner, Figma's, and the ring the sidebar uses.
export default function SpinnerOverview() {
  return (
    <div role="status" aria-label="Loading" className="flex items-center gap-[32px]">
      <DualSpinner className="size-[24px] text-text-secondary" />
      <RingSpinner className="size-[24px] text-text-secondary" />
    </div>
  )
}
