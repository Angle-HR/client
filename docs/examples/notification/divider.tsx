import { Divider } from '@/components/ui/notification'

export default function DividerExample() {
  return (
    <div className="flex w-[240px] flex-col gap-[16px]">
      <Divider />
      <Divider width="hairline" />
      <Divider width="medium" dashed />
      <Divider width="medium" double dashed />
    </div>
  )
}
