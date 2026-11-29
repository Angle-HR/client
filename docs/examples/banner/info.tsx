import { BannerInfo } from '@/components/ui/banner'

export default function BannerInfoExample() {
  return (
    <div className="w-[384px] max-w-full">
      <BannerInfo
        title="EU Pay Transparency Directive"
        body="Directive 2023/970 requires a salary range to be disclosed in job adverts or before the first interview, for roles in the EU."
      />
    </div>
  )
}
