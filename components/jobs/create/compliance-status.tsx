'use client'

import Link from 'next/link'
import { Fragment } from 'react'

import { Status, type StatusKind } from '@/components/ui/status'
import { useOpenVerification } from '@/components/verification/verification-provider'
import { VERIFICATION_HREF } from '@/lib/jobs/publish-step'

import type { ComplianceState } from '@/lib/jobs/publish-step'
import type { MouseEvent, ReactNode } from 'react'

/**
 * The compliance result on the Publish step: a Status with its bullets.
 * Figma: the Status component 9253:302366, in the three states of 9270:394633.
 */

const STATUS: Record<ComplianceState, { status: StatusKind; label: string }> = {
  compliant: { status: 'success', label: 'Compliant' },
  'not-compliant': { status: 'warning', label: 'Not Compliant' },
  unverified: { status: 'error', label: 'Company account is still unverified' },
}

interface ComplianceStatusProps {
  state: ComplianceState
  bullets: string[]
  links?: (string | undefined)[]
  individual?: boolean
}

function ComplianceStatus({ state, bullets, links, individual }: ComplianceStatusProps): ReactNode {
  const openVerification = useOpenVerification()
  const { status } = STATUS[state]

  // A company's verification is a pop-up, so it opens over this step and
  // closing it stays here. An individual's is a page of its own, as is a click
  // that asks for a new tab.
  function fix(event: MouseEvent, href: string): void {
    if (href !== VERIFICATION_HREF || individual) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (openVerification()) event.preventDefault()
  }

  const label =
    state === 'unverified' && individual ? 'Your account is still unverified' : STATUS[state].label
  return (
    <Status
      status={status}
      subtext={bullets.map((bullet, index) => {
        const link = links?.[index]
        return (
          <Fragment key={index}>
            {bullet}
            {link ? (
              <>
                {' '}
                <Link
                  href={link}
                  onClick={(event) => fix(event, link)}
                  className="text-text-primary underline"
                >
                  Fix this
                </Link>
              </>
            ) : null}
          </Fragment>
        )
      })}
    >
      {label}
    </Status>
  )
}

export { ComplianceStatus }
