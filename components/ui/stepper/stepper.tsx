'use client'

import Link from 'next/link'
import { useEffect, useRef, type ReactElement } from 'react'

interface StepperStep {
  label: string
  /** Where the step leads. Without it the step is plain text, as the open one is. */
  href?: string
  /**
   * Figma's active/completed: the text in primary and its "›" in secondary.
   * Off, both are tertiary.
   */
  completed?: boolean
  /** The page you're on. Marked with `aria-current` and kept in view. */
  current?: boolean
}

interface StepperProps {
  steps: StepperStep[]
  /** Names the trail for screen readers, e.g. "Job creation steps". */
  'aria-label': string
  /** `step` for a flow's steps, `page` for a trail back to where you came from. */
  currentAs?: 'step' | 'page'
  /** Figma's "show Chevron" on the last step: a trail that ends on "›". */
  endsWithChevron?: boolean
  className?: string
}

/**
 * A trail of steps or places: "Jobs › Job details › Application form". It's
 * Figma's StepperItem in a stepper-wrapper; see stepper.figma.ts.
 */
function Stepper({
  steps,
  'aria-label': label,
  currentAs = 'step',
  endsWithChevron = false,
  className = '',
}: StepperProps): ReactElement {
  const trailRef = useRef<HTMLElement>(null)
  const currentIndex = steps.findIndex((step) => step.current)

  // Not in Figma: when the trail is cut off, keep the open step in view and
  // fade the right edge while more is hidden there.
  useEffect(() => {
    const trail = trailRef.current
    if (!trail) return
    const fade = () =>
      trail.toggleAttribute(
        'data-overflow',
        trail.scrollLeft + trail.clientWidth < trail.scrollWidth - 1,
      )
    const update = () => {
      const open = trail.querySelector<HTMLElement>('[aria-current]')
      if (open && trail.scrollWidth > trail.clientWidth + 1) {
        const end = open.offsetLeft + open.offsetWidth + 24
        if (end > trail.scrollLeft + trail.clientWidth) trail.scrollLeft = end - trail.clientWidth
      }
      fade()
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(trail)
    trail.addEventListener('scroll', fade, { passive: true })
    return () => {
      observer.disconnect()
      trail.removeEventListener('scroll', fade)
    }
  }, [currentIndex])

  return (
    <nav
      ref={trailRef}
      aria-label={label}
      className={`relative flex min-w-0 items-center overflow-x-auto px-[8px] whitespace-nowrap [scrollbar-width:none] data-overflow:mask-[linear-gradient(to_right,black_calc(100%-24px),transparent)] [&::-webkit-scrollbar]:hidden ${className}`}
    >
      <ol className="flex items-center">
        {steps.map((step, index) => {
          const chevron = index < steps.length - 1 || endsWithChevron
          return (
            <li
              key={`${index}-${step.label}`}
              aria-current={step.current ? currentAs : undefined}
              className={`flex items-center pl-[10px] text-body-xs leading-19_2 ${step.completed ? 'text-text-primary' : 'text-text-tertiary'}`}
            >
              {step.href ? (
                <Link
                  href={step.href}
                  className="transition-colors duration-100 hover:text-text-primary"
                >
                  {step.label}
                </Link>
              ) : (
                <span>{step.label}</span>
              )}
              {chevron ? (
                <span
                  aria-hidden="true"
                  className={`flex w-[21px] justify-center ${step.completed ? 'text-text-secondary' : 'text-text-tertiary'}`}
                >
                  ›
                </span>
              ) : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export { Stepper }
export type { StepperProps, StepperStep }
