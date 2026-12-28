'use client'

import { type ReactElement } from 'react'

import { Button } from '@/components/ui'
import { getApiError } from '@/lib/api-error'
import { useRequestKybReview } from '@/lib/mutations'
import { useKyb } from '@/lib/queries'

/** There is no registry to check for an individual, so a person reviews their identity. */
const INDIVIDUAL_HEADLINE: Record<string, string> = {
  verified: 'Your account is verified',
  pending: 'Your identity is being reviewed',
  failed: 'Your identity review did not pass',
}

const sectionText = 'text-body-xs leading-19_2 text-text-tertiary'

/**
 * An individual's identity review. A company's verification is pop-ups over
 * the dashboard instead (components/verification). Not in Figma, which only
 * draws the company's.
 */
function VerificationView(): ReactElement {
  const kyb = useKyb()
  const requestReview = useRequestKybReview()
  const state = kyb.data

  if (kyb.isPending) return <div className="p-[24px]" aria-busy />
  if (kyb.isError || !state) {
    return (
      <p role="alert" className="p-[24px] text-body-s text-text-secondary">
        We couldn&apos;t load your verification. Try again in a moment.
      </p>
    )
  }

  const status = state.status ?? 'pending'
  return (
    <div className="flex w-[640px] max-w-full flex-col gap-[24px] p-[24px]">
      <h1 className="text-body-xl leading-24 font-semibold text-text-primary">
        {INDIVIDUAL_HEADLINE[status] ?? INDIVIDUAL_HEADLINE.pending}
      </h1>
      {status === 'pending' ? (
        <p className={sectionText}>
          A member of our team reviews every personal account by hand. We&apos;ll email you when
          it&apos;s done. You can keep drafting jobs in the meantime; publishing opens once
          you&apos;re verified.
        </p>
      ) : null}
      {status === 'verified' ? <p className={sectionText}>You can publish jobs.</p> : null}
      {status === 'failed' ? (
        <>
          {state.failure_reason ? <p className={sectionText}>{state.failure_reason}</p> : null}
          <Button
            type="button"
            variant="primary"
            accent="blue"
            size="md"
            className="w-fit"
            loading={requestReview.isPending}
            onClick={() => requestReview.mutate()}
          >
            Request a new review
          </Button>
        </>
      ) : null}
      {requestReview.isError ? (
        <p role="alert" className={sectionText}>
          {getApiError(requestReview.error)?.message ?? 'That did not go through. Try again.'}
        </p>
      ) : null}
    </div>
  )
}

export { VerificationView }
