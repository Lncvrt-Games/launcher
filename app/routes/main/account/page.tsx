'use client'

import { Link, Navigate } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowsRotate,
  faKey,
  faPenToSquare,
  faRightFromBracket,
  faShieldHalved,
  faUser,
  faUserShield
} from '@fortawesome/free-solid-svg-icons'
import { SettingsSection, SettingRow } from '../../../components/SettingsUI'
import { AccountFrame } from '../../../components/AccountUI'
import { useGlobal } from '../../../providers/GlobalProvider'
import { refreshManifest } from '../../../lib/account'

export default function AccountOverviewPage () {
  const {
    account,
    accountSession,
    accountId,
    accountName,
    accountAdmin,
    setServerVersionList
  } = useGlobal()

  if (!accountSession || !accountId || !accountName)
    return <Navigate to='/main/account/login' replace />

  return (
    <AccountFrame icon={accountAdmin ? faUserShield : faUser} title='Account'>
      <div className='flex flex-col gap-4 pb-4'>
        <div className='account-hero'>
          <span className='account-hero-avatar'>
            <FontAwesomeIcon icon={accountAdmin ? faUserShield : faUser} />
          </span>
          <div className='min-w-0'>
            <p className='text-lg font-medium truncate'>{accountName}</p>
            <p className='text-sm text-gray-300'>
              {accountAdmin ? 'Signed in as an admin' : 'Signed in'}
            </p>
          </div>
        </div>

        <div className='settings-grid'>
          <SettingsSection
            icon={faUser}
            title='Profile'
            description='How you sign in to your account.'
          >
            <SettingRow
              icon={faPenToSquare}
              label='Change username'
              description='Pick a new name for your account.'
              control={
                <Link to='/main/account/username' className='button btntheme1'>
                  Change
                </Link>
              }
            />
            <SettingRow
              icon={faKey}
              label='Change password'
              description='Update the password you sign in with.'
              control={
                <Link to='/main/account/password' className='button btntheme1'>
                  Change
                </Link>
              }
            />
          </SettingsSection>

          <SettingsSection
            icon={faShieldHalved}
            title='Session'
            description='Keep the launcher signed in.'
          >
            <SettingRow
              icon={faArrowsRotate}
              label='Refresh login'
              description='Sign in again if your session has expired.'
              control={
                <Link to='/main/account/refresh-login' className='button btntheme1'>
                  Refresh
                </Link>
              }
            />
            <SettingRow
              icon={faRightFromBracket}
              label='Log out'
              description='Signs this launcher out of your account.'
              control={
                <button
                  className='button btn-danger flex items-center gap-2'
                  onClick={async () => {
                    await refreshManifest('', setServerVersionList)
                    await account?.clear()
                  }}
                >
                  <FontAwesomeIcon icon={faRightFromBracket} />
                  Log out
                </button>
              }
            />
          </SettingsSection>
        </div>
      </div>
    </AccountFrame>
  )
}
