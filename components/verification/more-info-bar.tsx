import { MaskIcon } from '@/components/ui'

/**
 * The yellow bar over the whole app while we wait for more details from the
 * company (6094:99166). 32px tall; it pushes the dashboard down.
 *
 * On a phone the sentence wraps and the bar grows. Not in Figma.
 */
function MoreInfoBar() {
  return (
    <div
      role="status"
      className="flex min-h-[32px] w-full shrink-0 items-center justify-center bg-bg-banner-warning px-[16px] py-[6px]"
    >
      <div className="flex items-start gap-[4px] p-[3px] text-text-primary">
        <MaskIcon src="/dashboard/icons/exclamation-triangle-solid.svg" size={14} />
        <p className="pt-[calc((14px-0.727em)/2)] text-body-xs leading-19_2 font-medium text-trim-cap-lines">
          We need a few more details to verify your account. Check your email for the next steps.
        </p>
      </div>
    </div>
  )
}

export { MoreInfoBar }
