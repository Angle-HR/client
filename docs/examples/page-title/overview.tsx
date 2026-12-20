import { PageTitle } from '@/components/ui/page-title'

export default function PageTitleOverview() {
  return (
    <div className="flex flex-col items-start gap-[16px] overflow-x-auto">
      <PageTitle state="main">Job creation</PageTitle>
      <PageTitle state="sub" as="h3">
        Publish step
      </PageTitle>
      <PageTitle state="others" as="h4">
        Error states
      </PageTitle>
    </div>
  )
}
