import { Skeleton } from '@/components/ui/skeleton'

// Skeleton has no sizes of its own: give it the size of what it stands in for.
export default function SkeletonSizes() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex w-[280px] flex-col gap-[12px]">
      <Skeleton className="h-[13px] w-[120px]" />
      <Skeleton className="h-[17px] w-full" />
      <Skeleton className="h-[32px] w-full" />
    </div>
  )
}
