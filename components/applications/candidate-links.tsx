'use client'

import { type ReactElement } from 'react'

import { DashboardIcon } from '@/components/dashboard/nav-config'
import { Chip } from '@/components/ui'

import type { ApplicantLink, ApplicantLinkKind } from '@/lib/applications/api'

/**
 * Figma Table/Link-item (9624:457426): one link is a grey chip with its icon
 * and name (Multi=No); two or more are icon-only chips 6px apart (Multi=Yes).
 * The icons are Figma's: globe-alt (solid), Linkedln, Github and Twitter.
 */
const LINK_META: Record<ApplicantLinkKind, { label: string; icon: string }> = {
  website: { label: 'Website', icon: 'globe-alt-solid' },
  // Figma spells it "Linkedln"; the label should not ship that typo.
  linkedin: { label: 'LinkedIn', icon: 'linkedln' },
  github: { label: 'GitHub', icon: 'github' },
  x: { label: 'X', icon: 'twitter' },
}

interface CandidateLinksProps {
  links: ReadonlyArray<ApplicantLink>
  /** Whose links, for the screen-reader names ("LinkedIn of Amara Okafor"). */
  name: string
}

function CandidateLinks({ links, name }: CandidateLinksProps): ReactElement | null {
  if (links.length === 0) return null
  const multi = links.length > 1
  return (
    <span className="flex min-w-0 items-center gap-[6px]">
      {links.map((link) => {
        const meta = LINK_META[link.kind]
        return (
          // Not in Figma: each chip opens the link in a new tab.
          <a
            key={`${link.kind}:${link.url}`}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${meta.label} of ${name} (opens in a new tab)`}
            title={multi ? meta.label : undefined}
            className="inline-flex min-w-0 rounded-sm-7 outline-none focus-visible:outline-1 focus-visible:outline-bg-selection-controls-selected focus-visible:outline-solid"
          >
            <Chip
              label={meta.label}
              tone="secondary"
              withText={!multi}
              icon={
                <span className="inline-flex text-text-secondary">
                  <DashboardIcon name={meta.icon} size={12} />
                </span>
              }
            />
          </a>
        )
      })}
    </span>
  )
}

export { CandidateLinks, LINK_META }
export type { CandidateLinksProps }
