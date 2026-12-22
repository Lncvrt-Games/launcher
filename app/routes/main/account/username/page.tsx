'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { message } from '@tauri-apps/plugin-dialog'
import { faFloppyDisk, faPenToSquare, faUser } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { AccountCard, AccountField, AccountFrame } from '../../../../components/AccountUI'
import { useGlobal } from '../../../../providers/GlobalProvider'
import { accountRequest } from '../../../../lib/account'

export default function AccountUsernamePage () {
  const { account, accountSession } = useGlobal()
  const navigate = useNavigate()
  const [newUsername, setNewUsername] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const result = await accountRequest(
      'change-username',
      { newUsername },
      accountSession ?? ''
    )
    if (result.tampered) {
      await message(
        "Failed to change username, there was an issue validating the data wasn't tampered with.",
        { title: 'Request tampered', kind: 'error' }
      )
      return
    }
    if (!result.success) {
      await message(result.message || 'n/a', {
        title: 'Failed to change username',
        kind: 'error'
      })
      return
    }
    await account?.set('session', result.data)
    await account?.set('name', newUsername)
    navigate('/main/account', { replace: true })
  }

  return (
    <AccountFrame icon={faPenToSquare} title='Change username' back>
      <AccountCard>
        <form className='flex flex-col gap-3' onSubmit={submit}>
          <AccountField
            icon={faUser}
            id='new-username'
            name='new-username'
            placeholder='New username'
            autoComplete='username'
            value={newUsername}
            onChange={e => setNewUsername(e.target.value)}
            required
          />
          <button type='submit' className='button btn-primary flex items-center justify-center gap-2'>
            <FontAwesomeIcon icon={faFloppyDisk} />
            Save username
          </button>
        </form>
      </AccountCard>
    </AccountFrame>
  )
}
