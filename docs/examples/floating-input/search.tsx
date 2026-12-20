'use client'

import { FloatingInputSearch } from '@/components/ui/floating-input'
import { Tag } from '@/components/ui/tags/tag'

export default function FloatingInputSearchExample() {
  return (
    <div className="flex w-[246px] flex-col gap-[12px] bg-bg-light">
      <FloatingInputSearch aria-label="Search, medium" />
      <FloatingInputSearch aria-label="Search, small" size="small" />
      <FloatingInputSearch aria-label="Search, hover border" hoverBorder placeholder="Hover me…" />
      <FloatingInputSearch
        aria-label="Search, with chips"
        chips={
          <>
            <Tag label="Design" color="green" size="xs" />
            <Tag label="Remote" color="green" size="xs" />
          </>
        }
      />
      <FloatingInputSearch aria-label="Search, error" invalid defaultValue="No match" />
    </div>
  )
}
