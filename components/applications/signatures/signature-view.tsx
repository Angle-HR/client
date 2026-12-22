import { useMemo, type ReactElement } from 'react'

/**
 * A signature as an email shows it (Figma 10670:735001): in the message's own
 * text style, its links not marked until hovered, its picture 44px tall.
 */
function SignatureView({
  html,
  className = '',
}: {
  /** Already cleaned (`cleanSignature`). */
  html: string
  className?: string
}): ReactElement {
  // The same object while the HTML is the same: React writes it again for a new one.
  const inner = useMemo(() => ({ __html: html }), [html])
  return (
    <div
      className={`text-body-s leading-19_5 [overflow-wrap:anywhere] text-text-primary [&_a]:hover:underline [&_img]:h-[44px] [&_img]:w-auto [&_img]:max-w-full [&_img]:object-contain [&_ol]:list-decimal [&_ol]:pl-[20px] [&_ul]:list-disc [&_ul]:pl-[20px] ${className}`}
      dangerouslySetInnerHTML={inner}
    />
  )
}

export { SignatureView }
