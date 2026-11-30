import type { PageTitleState } from './page-title.figma'
import type { HTMLAttributes, ReactNode } from 'react'

// All values from page-title.figma.ts (Figma 1666:28879). Class strings are
// spelled out so Tailwind can see them.

const STATE: Record<PageTitleState, string> = {
  main: 'bg-blue-8 text-[70px]',
  sub: 'bg-fuchsia-1 text-[60px]',
  others: 'bg-green-3 text-[50px]',
}

type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'div'

interface PageTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  /** Figma's state: `main` is the largest, on blue; `sub` on dark fuchsia; `others` on dark green. */
  state?: PageTitleState
  /** The element to render. Defaults to `h2`. */
  as?: HeadingTag
  children: ReactNode
}

/**
 * Figma's Page-titles: a big white title on a coloured box, used to label the
 * frames on a flow page.
 */
function PageTitle({
  state = 'main',
  as: Tag = 'h2',
  children,
  className = '',
  ...props
}: PageTitleProps) {
  return (
    <Tag
      data-state={state}
      className={`inline-flex w-fit items-center p-[14px] font-sans leading-[normal] font-semibold tracking-tight whitespace-nowrap text-white ${STATE[state]} ${className}`}
      {...props}
    >
      {children}
    </Tag>
  )
}

export { PageTitle }
export type { PageTitleProps }
