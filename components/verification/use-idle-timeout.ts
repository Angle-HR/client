import { useEffect, useEffectEvent } from 'react'

const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

/** Calls `onIdle` once nothing has been pressed, typed or moved for `ms`, while `active`. */
function useIdleTimeout(active: boolean, ms: number, onIdle: () => void): void {
  const idle = useEffectEvent(onIdle)

  useEffect(() => {
    if (!active) return
    let timer = window.setTimeout(() => idle(), ms)
    const restart = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => idle(), ms)
    }
    for (const type of ACTIVITY) window.addEventListener(type, restart, { passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of ACTIVITY) window.removeEventListener(type, restart)
    }
  }, [active, ms])
}

export { useIdleTimeout }
