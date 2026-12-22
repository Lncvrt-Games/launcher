'use client'

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { ReactNode } from 'react'

export function SettingsSection ({
  icon,
  title,
  description,
  danger = false,
  children
}: {
  icon: IconDefinition
  title: string
  description?: string
  danger?: boolean
  children: ReactNode
}) {
  return (
    <section className={`settings-section ${danger ? 'danger' : ''}`}>
      <header className='settings-section-head'>
        <span className='page-heading-icon'>
          <FontAwesomeIcon icon={icon} />
        </span>
        <div className='min-w-0'>
          <h2 className='settings-section-title'>{title}</h2>
          {description && <p className='settings-section-desc'>{description}</p>}
        </div>
      </header>
      <div className='flex flex-col'>{children}</div>
    </section>
  )
}

export function SettingRow ({
  icon,
  label,
  description,
  control,
  title
}: {
  icon?: IconDefinition
  label: string
  description?: string
  control: ReactNode
  title?: string
}) {
  return (
    <div className='settings-row' title={title}>
      <div className='flex items-center gap-3 min-w-0'>
        {icon && (
          <span className='settings-row-icon'>
            <FontAwesomeIcon icon={icon} />
          </span>
        )}
        <div className='min-w-0'>
          <p className='settings-row-label'>{label}</p>
          {description && <p className='settings-row-desc'>{description}</p>}
        </div>
      </div>
      <div className='shrink-0 flex items-center'>{control}</div>
    </div>
  )
}

export function Switch ({
  checked,
  onChange,
  disabled = false,
  label
}: {
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
  label: string
}) {
  return (
    <button
      type='button'
      role='switch'
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`switch ${checked ? 'on' : ''}`}
    >
      <span className='switch-thumb' />
    </button>
  )
}
