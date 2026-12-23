import { DualSpinner } from '@/components/ui/icons'

// 11 and 14px in a Status, 17px in the verification dialog. The dots scale with it.
export default function SpinnerSizes() {
  return (
    <div role="status" aria-label="Loading" className="flex items-center gap-[24px]">
      <DualSpinner className="size-[11px] text-text-secondary" />
      <DualSpinner className="size-[14px] text-text-secondary" />
      <DualSpinner className="size-[17px] text-text-secondary" />
    </div>
  )
}
