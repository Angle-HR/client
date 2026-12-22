import { SectionRule } from '@/components/jobs/create/job-details-form'
import { Skeleton } from '@/components/ui/skeleton'

/** A label above a 32px field, as the form's fields are. */
function Field({ className = '' }: { className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-[6px] ${className}`}>
      <Skeleton className="h-[9px] w-[72px]" />
      <Skeleton className="h-[32px] w-full" />
    </div>
  )
}

/**
 * Not in Figma: what Job details shows while a draft or template loads, so
 * nobody types into an empty form that the saved values then replace (or
 * that would save over them). Built from the Skeleton, in the shape of the
 * form's first two sections: 7px section titles 24px above 9px labels,
 * 6px above 32px fields, as measured on the loaded form.
 */
function JobDetailsLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading job details"
      className="flex flex-col gap-40 min-[1240px]:gap-44"
    >
      <div className="flex flex-col gap-24">
        <Skeleton className="h-[7px] w-[148px]" />
        <Field />
        <div className="flex gap-[16px]">
          <Field className="flex-[299]" />
          <Field className="flex-[182]" />
          <Field className="flex-[98]" />
        </div>
      </div>
      <SectionRule />
      <div className="flex flex-col gap-24">
        <Skeleton className="h-[7px] w-[140px]" />
        <div className="flex gap-[8px]">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-[64px] w-[86px]" />
          ))}
        </div>
        <Skeleton className="h-[9px] w-[260px]" />
      </div>
    </div>
  )
}

export { JobDetailsLoading }
