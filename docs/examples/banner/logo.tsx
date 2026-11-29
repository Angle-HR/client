import { Logo } from '@/components/ui/banner'

export default function LogoExample() {
  return (
    <div className="flex flex-wrap items-center gap-[24px]">
      <Logo size="sm" />
      <Logo size="lg" />
      <Logo size="favicon" />
    </div>
  )
}
