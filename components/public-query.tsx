'use client'

import { useEffect, useRef } from 'react'

import { Button } from '@/components/ui'

import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactElement, ReactNode, Ref } from 'react'

interface PublicQueryProps<T> {
  /** Null data means there is no such thing, or it has ended. */
  query: UseQueryResult<T | null>
  /** What is loading, as in "Loading job…" and "We couldn’t load this job". */
  noun: string
  /** What to say when there is no such thing. */
  missing: { title: string; detail: string }
  /** Room around the messages, on pages that don't have it themselves. */
  className?: string
  children: (data: T) => ReactElement
}

/**
 * What a public page shows while its data loads, when it can't be loaded, when there is none, and
 * once it is there. Candidates decide things on these pages, so a failed request is never called
 * missing, and one that fails after the data has loaded changes nothing.
 */
function PublicQuery<T>({
  query,
  noun,
  missing,
  className,
  children,
}: PublicQueryProps<T>): ReactElement {
  const { data, errorUpdateCount, isPending, isPaused, isFetching, refetch } = query
  const content = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  const answered = data !== undefined

  // "Try again" goes away once it has worked, so whoever pressed it goes on from the content.
  useEffect(() => {
    if (!answered || !retried.current) return
    retried.current = false
    content.current?.focus({ preventScroll: true })
  }, [answered])

  if (data != null) {
    return (
      <div ref={content} tabIndex={-1} className="outline-none">
        {children(data)}
      </div>
    )
  }

  // Paused: the browser is offline, and the request waits for the connection. A query that is tried
  // again counts as pending too, but the button that was pressed has to stay.
  if (isPending && !isPaused && errorUpdateCount === 0) {
    return (
      <p role="status" className={className}>
        Loading {noun}…
      </p>
    )
  }

  if (data === null) {
    return (
      <Message ref={content} title={missing.title} className={className}>
        <p className="text-text-secondary">{missing.detail}</p>
      </Message>
    )
  }

  return (
    <Message title={`We couldn’t load this ${noun}`} className={className}>
      <p className="text-text-secondary">
        It may be your connection, or a problem on our side. Try again in a moment.
      </p>
      <Button
        variant="secondary"
        size="md"
        className="mt-[8px] w-fit"
        loading={isFetching}
        onClick={() => {
          retried.current = true
          void refetch()
        }}
      >
        Try again
      </Button>
    </Message>
  )
}

function Message({
  ref,
  title,
  className = '',
  children,
}: {
  ref?: Ref<HTMLDivElement>
  title: string
  className?: string
  children: ReactNode
}): ReactElement {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className={`flex flex-col gap-[8px] text-text-primary outline-none ${className}`}
    >
      <h1 className="text-[25px] leading-[1.3] font-medium">{title}</h1>
      {children}
    </div>
  )
}

export { PublicQuery }
