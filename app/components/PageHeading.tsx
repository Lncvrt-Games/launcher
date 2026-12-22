'use client'

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { ReactNode } from 'react'

export default function PageHeading ({
  icon,
  children,
  className = '',
  variant = 'page'
}: {
  icon: IconDefinition
  children: ReactNode
  className?: string
  variant?: 'page' | 'popup'
}) {
  if (variant === 'popup')
    return (
      <div className={`popup-heading ${className}`}>
        <span className='page-heading-icon'>
          <FontAwesomeIcon icon={icon} />
        </span>
        <h2 className='popup-title'>{children}</h2>
      </div>
    )
  return (
    <div className={`page-heading ${className}`}>
      <span className='page-heading-icon'>
        <FontAwesomeIcon icon={icon} />
      </span>
      <h1 className='page-title'>{children}</h1>
    </div>
  )
}
