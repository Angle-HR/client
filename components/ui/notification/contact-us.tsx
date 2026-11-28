'use client'

import { forwardRef, type ButtonHTMLAttributes } from 'react'

import { ChatBubbleLeftRight } from '../icons'

interface ContactUsButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string
}

const ContactUsButton = forwardRef<HTMLButtonElement, ContactUsButtonProps>(
  function ContactUsButton(
    { className = '', type = 'button', 'aria-label': ariaLabel = 'Contact support', ...props },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={ariaLabel}
        // Figma (notification.figma.ts, CONTACT_US): bg/light, so it's #222 in
        // dark mode. Hover in 100ms ease in, out 50ms ease out.
        className={`inline-flex size-[48px] shrink-0 items-center justify-center rounded-full bg-bg-light p-[12px] text-text-tertiary shadow-slots-small transition-colors duration-[50ms] ease-figma-out hover:text-text-secondary hover:duration-100 hover:ease-figma-in ${className}`}
        {...props}
      >
        {/* Figma: the glyph is 21.6 × 19.2px, centred in the 24px icon frame. */}
        <ChatBubbleLeftRight className="h-[19.2px] w-[21.6px]" />
      </button>
    )
  },
)

export { ContactUsButton }
export type { ContactUsButtonProps }
