'use client'

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { ReactNode } from 'react'
import GameIcon from './GameIcon'

export default function PageHeading ({
  icon,
  gameIcon,
  children,
  className = '',
  variant = 'page'
}: {
  icon: IconDefinition
  gameIcon?: number | null
  children: ReactNode
  className?: string
  variant?: 'page' | 'popup'
}) {
  const size = variant === 'popup' ? 'w-8 h-8' : 'w-10 h-10'
  const hasArt = !!gameIcon
  const tile = (
    <span
      className={
        hasArt
          ? `game-art flex justify-center items-center shrink-0 ${size}`
          : 'page-heading-icon'
      }
    >
      {gameIcon !== undefined ? (
        <GameIcon icon={gameIcon} fallback={icon} className='w-full h-full' />
      ) : (
        <FontAwesomeIcon icon={icon} />
      )}
    </span>
  )
  if (variant === 'popup')
    return (
      <div className={`popup-heading ${className}`}>
        {tile}
        <h2 className='popup-title'>{children}</h2>
      </div>
    )
  return (
    <div className={`page-heading ${className}`}>
      {tile}
      <h1 className='page-title'>{children}</h1>
    </div>
  )
}
