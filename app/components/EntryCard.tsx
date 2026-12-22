'use client'

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { MouseEventHandler, ReactNode } from 'react'

export function MetaItem ({
  icon,
  text,
  tone = 'neutral',
  title
}: {
  icon: IconDefinition
  text: string
  tone?: 'neutral' | 'good' | 'warn'
  title?: string
}) {
  return (
    <span
      className={`meta-item meta-${tone}`}
      title={title}
    >
      <FontAwesomeIcon icon={icon} />
      {text}
    </span>
  )
}

export default function EntryCard ({
  icon,
  title,
  tag,
  meta,
  actions,
  hint,
  onClick,
  onContextMenu
}: {
  icon: IconDefinition
  title: string
  tag?: string
  meta?: ReactNode
  actions?: ReactNode
  hint?: string
  onClick?: MouseEventHandler<HTMLDivElement>
  onContextMenu?: MouseEventHandler<HTMLDivElement>
}) {
  return (
    <div
      role='button'
      tabIndex={0}
      className='entry-card group'
      title={hint}
      onClick={onClick}
      onContextMenu={onContextMenu}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.click()
      }}
    >
      <span className='entry-card-icon'>
        <FontAwesomeIcon icon={icon} />
      </span>
      <div className='entry-card-body'>
        <div className='flex items-center gap-2 min-w-0'>
          <p className='entry-card-title'>{title}</p>
          {tag && <span className='entry-card-tag'>{tag}</span>}
        </div>
        {meta && <div className='entry-card-meta'>{meta}</div>}
      </div>
      {actions && (
        <div
          className='entry-card-actions'
          onClick={e => e.stopPropagation()}
          onContextMenu={e => e.stopPropagation()}
        >
          {actions}
        </div>
      )}
      <FontAwesomeIcon icon={faChevronRight} className='entry-card-chevron' />
    </div>
  )
}
