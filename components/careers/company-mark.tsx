import { Avatar, getInitials } from '@/components/ui'

import type { ReactElement } from 'react'

interface CompanyMarkProps {
  name: string
  logo?: string
  /** 24px on the careers page (9346:561511), 20px on a job (9346:561644). */
  size: 20 | 24
}

/**
 * The company's logo beside its name on the public pages: a square avatar.
 * Not in Figma, which always has a logo: without one, the name's first letter.
 */
function CompanyMark({ name, logo, size }: CompanyMarkProps): ReactElement {
  return (
    <span aria-hidden="true" className="flex shrink-0">
      <Avatar
        type={logo ? 'image-border' : 'initials'}
        circular={false}
        size={size}
        src={logo}
        text={getInitials(name, 1)}
      />
    </span>
  )
}

export { CompanyMark }
export type { CompanyMarkProps }
