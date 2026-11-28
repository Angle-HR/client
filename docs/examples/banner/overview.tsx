'use client'

import { BannerSmall } from '@/components/ui/banner'

export default function BannerOverview() {
  return (
    <div className="flex flex-col items-start gap-[8px]">
      <BannerSmall state="info" showCloseButton={false} withButton onUndo={() => {}}>
        Job reopened
      </BannerSmall>
      <BannerSmall state="success">Changes saved</BannerSmall>
      <BannerSmall state="error">Couldn&apos;t save the job</BannerSmall>
    </div>
  )
}
