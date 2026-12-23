'use client'

import { useState } from 'react'

import { AccessMenu, AccessMenuItem, AccessMenuSection } from '@/components/jobs/create/access-menu'
import { toAnchor, type AnchorRect } from '@/components/jobs/floating'
import { TextButton } from '@/components/ui/button'
import { LEVEL_MENU_LABEL, type AccessLevel } from '@/lib/jobs/permissions-step'

const LEVELS: AccessLevel[] = ['view', 'review', 'manage']

// The Permissions step's menu: levels with a tick on the current one, a line,
// then actions.
export default function MenusAccess() {
  const [level, setLevel] = useState<AccessLevel>('review')
  const [anchor, setAnchor] = useState<AnchorRect | null>(null)
  const close = () => setAnchor(null)
  return (
    <>
      <TextButton
        wrapped
        underline="never"
        aria-haspopup="listbox"
        aria-expanded={anchor !== null}
        onClick={(event) => setAnchor(toAnchor(event.currentTarget.getBoundingClientRect()))}
      >
        {LEVEL_MENU_LABEL[level]}
      </TextButton>
      {anchor ? (
        <AccessMenu label="Access for Alice Okafor" anchor={anchor} onClose={close}>
          <AccessMenuSection border>
            {LEVELS.map((each) => (
              <AccessMenuItem
                key={each}
                label={LEVEL_MENU_LABEL[each]}
                checked={each === level}
                onSelect={() => {
                  setLevel(each)
                  close()
                }}
              />
            ))}
          </AccessMenuSection>
          <AccessMenuSection title="Actions">
            <AccessMenuItem label="Revoke access" danger onSelect={close} />
          </AccessMenuSection>
        </AccessMenu>
      ) : null}
    </>
  )
}
