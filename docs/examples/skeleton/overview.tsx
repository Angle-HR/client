import { SidebarItem } from '@/components/ui/sidebar'
import { Skeleton } from '@/components/ui/skeleton'

// Figma's loading bars, where Figma draws them: a sidebar section label and its
// items, open and collapsed.
export default function SkeletonOverview() {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex items-start gap-[32px]">
      <div className="flex w-[204px] flex-col gap-[2px]">
        <div className="flex h-[28px] items-center pl-[4px]">
          <Skeleton className="h-[13px] w-[48px]" />
        </div>
        <SidebarItem loading />
        <SidebarItem loading />
        <SidebarItem loading />
      </div>
      <div className="flex flex-col gap-[2px] pt-[30px]">
        <SidebarItem loading collapsed />
        <SidebarItem loading collapsed />
        <SidebarItem loading collapsed />
      </div>
    </div>
  )
}
