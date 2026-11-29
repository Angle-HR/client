'use client'

import { BannerLarge } from '@/components/ui/banner'

export default function BannerLargeExample() {
  return (
    <BannerLarge
      title="Job assigned"
      subText="The Data Analyst role has been assigned to Alice"
      topAction={{ label: 'View', onClick: () => {} }}
      onClose={() => {}}
      secondaryAction={{ label: 'Undo', onClick: () => {} }}
      primaryAction={{ label: 'Open job', onClick: () => {} }}
    />
  )
}
