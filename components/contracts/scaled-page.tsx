'use client'

import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'

import { PAGE_WIDTH } from '@/lib/contracts/fields'

/**
 * Not in Figma, which is only drawn on desktop: where there isn't room for the
 * contract's 800px it's drawn whole, smaller. Under `min` of its size, where
 * its fields would be too small to work with, it scrolls sideways instead.
 */
function ScaledPage({ min = 0, children }: { min?: number; children: ReactNode }): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const node = box.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(Math.min(1, Math.max(min, entry.contentRect.width / PAGE_WIDTH)))
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [min])
  return (
    <div ref={box} className="flex w-full justify-center-safe">
      <div style={{ zoom: scale }}>{children}</div>
    </div>
  )
}

export { ScaledPage }
