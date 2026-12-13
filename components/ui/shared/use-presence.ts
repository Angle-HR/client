import { useEffect, useState } from 'react'

/** Keeps something mounted for `ms` after it hides, so it can fade out. */
function usePresence(shown: boolean, ms: number) {
  const [mounted, setMounted] = useState(shown)
  if (shown && !mounted) setMounted(true)
  useEffect(() => {
    if (shown || !mounted) return
    const timer = window.setTimeout(() => setMounted(false), ms)
    return () => window.clearTimeout(timer)
  }, [shown, mounted, ms])
  return mounted
}

export { usePresence }
