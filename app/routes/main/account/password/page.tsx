'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { message } from '@tauri-apps/plugin-dialog'
import { faFloppyDisk, faKey } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { AccountCard, AccountField, AccountFrame } from '../../../../components/AccountUI'
import { useGlobal } from '../../../../providers/GlobalProvider'
import { accountRequest, refreshManifest } from '../../../../lib/account'

export default function AccountPasswordPage () {
  const { account, accountSession, setServerVersionList } = useGlobal()
  const navigate = useNavigate()
  const [newPassword, setNewPassword] = useState('')
  const [retypeNewPassword, setRetypeNewPassword] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()

    if (newPassword !== retypeNewPassword) {
      await message('Passwords must match', {
        title: "Passwords don't match!",
        kind: 'error'
      })
      return
    }

    const result = await accountRequest(
      'change-password',
      { newPassword },
      accountSession ?? ''
    )
    if (result.tampered) {
      await message(
        "Failed to change password, there was an issue validating the data wasn't tampered with.",
        { title: 'Request tampered', kind: 'error' }
      )
      return
    }
    if (!result.success) {
      await message(result.message || 'n/a', {
        title: 'Failed to change password',
        kind: 'error'
      })
      return
    }
    const session = result.data as string
    await refreshManifest(session, setServerVersionList)
    await account?.set('session', session)
    navigate('/main/account', { replace: true })
  }

  return (
    <AccountFrame icon={faKey} title='Change password' back>
      <AccountCard>
        <form className='flex flex-col gap-3' onSubmit={submit}>
          <AccountField
            icon={faKey}
            id='new-password'
            name='new-password'
            type='password'
            placeholder='New password'
            autoComplete='new-password'
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            required
          />
          <AccountField
            icon={faKey}
            id='retype-new-password'
            name='retype-new-password'
            type='password'
            placeholder='Re-type password'
            autoComplete='new-password'
            value={retypeNewPassword}
            onChange={e => setRetypeNewPassword(e.target.value)}
            required
          />
          <button type='submit' className='button btn-primary flex items-center justify-center gap-2'>
            <FontAwesomeIcon icon={faFloppyDisk} />
            Save password
          </button>
        </form>
      </AccountCard>
    </AccountFrame>
  )
}
