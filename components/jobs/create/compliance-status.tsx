import Link from 'next/link'
import { Fragment } from 'react'

import { Status, type StatusKind } from '@/components/ui/status'

import type { ComplianceState } from '@/lib/jobs/publish-step'
import type { ReactNode } from 'react'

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
  const { status } = STATUS[state]
  const label =
    state === 'unverified' && individual ? 'Your account is still unverified' : STATUS[state].label
  return (
    <Status
      status={status}
      subtext={bullets.map((bullet, index) => (
        <Fragment key={index}>
          {bullet}
          {links?.[index] ? (
            <>
              {' '}
              <Link href={links[index]} className="text-text-primary underline">
                Fix this
              </Link>
            </>
          ) : null}
        </Fragment>
      ))}
    >
      {label}
    </Status>
  )
}

export { ComplianceStatus }
