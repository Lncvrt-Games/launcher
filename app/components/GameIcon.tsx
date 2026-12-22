'use client'

import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGamepad } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'

export function gameIconUrl (icon: number) {
  return `https://games.lncvrt.xyz/api/launcher/download?redirect=1&downloadId=${icon}`
}

export default function GameIcon ({
  icon,
  fallback = faGamepad,
  className = ''
}: {
  icon?: number | null
  fallback?: IconDefinition
  className?: string
}) {
  const [failedId, setFailedId] = useState<number | null>(null)

  if (!icon || failedId === icon)
    return <FontAwesomeIcon icon={fallback} />

  return (
    <img
      src={gameIconUrl(icon)}
      alt=''
      draggable={false}
      className={`object-cover ${className}`}
      onError={() => setFailedId(icon)}
    />
  )
}
