'use client'

import Icon from '../assets/Icon.png'
import type { ReactNode } from 'react'

export default function UpdaterShell ({
  title,
  subtitle,
  action,
  children
}: {
  title: string
  subtitle?: ReactNode
  action?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className='updater-root'>
      <div className='updater-card'>
        <div className='updater-brand'>
          <img
            src={Icon}
            width={44}
            height={44}
            alt=''
            draggable={false}
            className='shrink-0'
          />
          <div className='min-w-0'>
            <p className='updater-title'>{title}</p>
            {subtitle && <p className='updater-subtitle'>{subtitle}</p>}
          </div>
          {action && <div className='ml-auto shrink-0'>{action}</div>}
        </div>
        {children}
      </div>
    </div>
  )
}
