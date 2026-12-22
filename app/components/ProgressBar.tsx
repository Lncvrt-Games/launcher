'use client'

import { useEffect, useRef, useState } from 'react'

type ProgressBarProps = {
  progress: number
  className?: string
}

const ANIMATION_MS = 250

export default function ProgressBar ({ progress, className = '' }: ProgressBarProps) {
  const [shown, setShown] = useState(progress)
  const shownRef = useRef(progress)

  useEffect(() => {
    const from = shownRef.current
    const to = progress
    if (from === to) return

    const start = performance.now()
    let frame = 0

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ANIMATION_MS)
      const eased = 1 - Math.pow(1 - t, 3)
      const value = from + (to - from) * eased
      shownRef.current = value
      setShown(value)
      if (t < 1) frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [progress])

  return (
    <div
      role='progressbar'
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(shown)}
      className={`progress-track ${className}`}
    >
      <div className='progress-fill' style={{ width: `${shown}%` }} />
    </div>
  )
}
