'use client'

import { useEffect, useState } from 'react'

function StepSetup({ onDone }: { onDone?: () => void }) {
  const [progress, setProgress] = useState(8)

  useEffect(() => {
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(id)
          return 100
        }
        return Math.min(100, prev + 6)
      })
    }, 120)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (progress < 100) return
    const timeout = window.setTimeout(() => onDone?.(), 400)
    return () => window.clearTimeout(timeout)
  }, [progress, onDone])

  return (
    <div className="flex w-[200px] flex-col items-center gap-[32px]">
      <div
        className="relative h-[4px] w-[100px] overflow-clip rounded-all border-[0.5px] border-border-light bg-bg-primary"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-label="Setting up your account"
      >
        <div
          // Each step takes as long as the wait for the next, at an even speed,
          // so the bar moves without stopping.
          className="absolute inset-0 origin-left bg-gradient-to-r from-blue-8 to-blue-9 transition-transform duration-[120ms] ease-linear"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>
      <p className="text-center text-subtitle-s font-semibold leading-23 text-text-primary">
        We&apos;re setting up your account
      </p>
    </div>
  )
}

export { StepSetup }
