const SUPPORT_EMAIL = 'support@tryopenhr.com'

/**
 * Stopgap for "Send us feedback": opens the user's mail client with the error
 * or request id prefilled. A real in-app flow needs design and a backend.
 */
function buildFeedbackMailto(
  options: {
    requestId?: string
    subject?: string
    /** What the person has already written, such as the support pop-up's message. */
    message?: string
  } = {},
): string {
  const subject = options.subject ?? 'Open HR feedback'
  // Room to type, or the message already written.
  const lines = [options.message?.trim() || '', '', '---']
  if (options.requestId) lines.push(`Error/request id: ${options.requestId}`)
  lines.push(`Page: ${typeof window === 'undefined' ? '' : window.location.href}`)
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
}

export { SUPPORT_EMAIL, buildFeedbackMailto }
