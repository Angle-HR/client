import { Button, MaskIcon } from '@/components/ui'

import type { VerificationFailure } from '@/lib/organization/verification'

interface VerificationFailedCardProps {
  failure: VerificationFailure
  onAction: () => void
}

/**
 * The red card at the foot of the sidebar when the company check fails
 * (6059:22420, "Verification Failed-A"): 204px wide on bg/secondary with 12px
 * corners and 10px padding. Its heights are 137px, or 156px when the text
 * takes three lines.
 */
function VerificationFailedCard({ failure, onAction }: VerificationFailedCardProps) {
  return (
    <section
      aria-label={failure.title}
      className="flex w-full flex-col items-start gap-[8px] rounded-lg-12 bg-bg-secondary p-[10px]"
    >
      <MaskIcon
        src="/dashboard/icons/exclamation-triangle-solid.svg"
        size={16}
        className="text-text-error"
      />
      <div className="flex w-full flex-col items-start gap-[14px]">
        <div className="flex w-full flex-col gap-[12px] py-[3px] text-body-xs leading-19_2">
          <p className="font-medium text-trim-cap-lines text-text-error">{failure.title}</p>
          <p className="text-trim-cap-lines text-text-primary">{failure.body}</p>
        </div>
        <Button
          type="button"
          variant="primary"
          accent="default"
          size="sm"
          aria-haspopup="dialog"
          iconSuffix={<MaskIcon src="/dashboard/icons/arrow-right-circle-solid.svg" size={14} />}
          onClick={onAction}
        >
          {failure.action}
        </Button>
      </div>
    </section>
  )
}

export { VerificationFailedCard }
