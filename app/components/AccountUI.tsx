'use client'

import { useState } from 'react'
import type { FormEvent, InputHTMLAttributes, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowLeft,
  faRightToBracket,
  faKey,
  faUser
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { message } from '@tauri-apps/plugin-dialog'
import { openUrl } from '@tauri-apps/plugin-opener'
import PageHeading from './PageHeading'
import { useGlobal } from '../providers/GlobalProvider'
import { accountRequest, refreshManifest, saveLogin } from '../lib/account'
import type { LoginData } from '../lib/account'

export function AccountFrame ({
  icon,
  title,
  back,
  children
}: {
  icon: IconDefinition
  title: string
  back?: boolean
  children: ReactNode
}) {
  return (
    <div className='mx-4 mt-4'>
      <div className='page-header'>
        <PageHeading icon={icon}>{title}</PageHeading>
        {back && (
          <Link to='/main/account' className='button btntheme1 flex items-center gap-2'>
            <FontAwesomeIcon icon={faArrowLeft} />
            Back
          </Link>
        )}
      </div>
      <div className='page-scroll'>{children}</div>
    </div>
  )
}

export function AccountCard ({ children }: { children: ReactNode }) {
  return <div className='account-card'>{children}</div>
}

export function AccountField ({
  icon,
  ...input
}: { icon: IconDefinition } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className='account-field'>
      <FontAwesomeIcon icon={icon} />
      <input className='input-field btntheme1' {...input} />
    </label>
  )
}

export function LoginForm ({
  errorTitle,
  showLinks = false,
  submitLabel,
  onDone
}: {
  errorTitle: string
  showLinks?: boolean
  submitLabel: string
  onDone: () => void
}) {
  const { account, setServerVersionList } = useGlobal()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const result = await accountRequest('login', { username, password })
    if (result.tampered) {
      await message(
        "Failed to login, there was an issue validating the data wasn't tampered with.",
        { title: 'Request tampered', kind: 'error' }
      )
      return
    }
    if (!result.success) {
      await message(result.message || 'n/a', { title: errorTitle, kind: 'error' })
      return
    }
    const login = result.data as LoginData
    await refreshManifest(login.session, setServerVersionList)
    await saveLogin(account, login)
    onDone()
  }

  return (
    <form className='flex flex-col gap-3' onSubmit={submit}>
      <AccountField
        icon={faUser}
        id='username'
        name='username'
        placeholder='Username'
        autoComplete='username'
        value={username}
        onChange={e => setUsername(e.target.value)}
        required
      />
      <AccountField
        icon={faKey}
        id='password'
        name='password'
        placeholder='Password'
        type='password'
        autoComplete='current-password'
        value={password}
        onChange={e => setPassword(e.target.value)}
        required
      />
      <button type='submit' className='button btn-primary flex items-center justify-center gap-2'>
        <FontAwesomeIcon icon={faRightToBracket} />
        {submitLabel}
      </button>
      {showLinks && (
        <div className='flex flex-col gap-2 pt-2 border-t border-(--col3)'>
          <button
            type='button'
            className='button btntheme1'
            onClick={async () => await openUrl('https://games.lncvrt.xyz/account/forgot-username')}
          >
            Forgot username?
          </button>
          <button
            type='button'
            className='button btntheme1'
            onClick={async () => await openUrl('https://games.lncvrt.xyz/account/forgot-password')}
          >
            Forgot password?
          </button>
          <button
            type='button'
            className='button btntheme1'
            onClick={async () => await openUrl('https://games.lncvrt.xyz/account/register')}
          >
            Don&apos;t have an account?
          </button>
        </div>
      )}
    </form>
  )
}

export function useAccountDone () {
  const navigate = useNavigate()
  return () => navigate('/main/account', { replace: true })
}
