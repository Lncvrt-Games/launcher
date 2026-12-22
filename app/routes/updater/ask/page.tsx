'use client'

import UpdaterShell from '../../../components/UpdaterShell'
import { verifySignature } from '../../../lib/util'
import { app } from '@tauri-apps/api'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { message } from '@tauri-apps/plugin-dialog'
import { fetch } from '@tauri-apps/plugin-http'
import { arch, platform } from '@tauri-apps/plugin-os'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowRight,
  faCircleNotch,
  faDownload,
  faFileLines
} from '@fortawesome/free-solid-svg-icons'
import { Suspense, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

function decodeBase64UrlUtf8 (base64Url: string) {
  let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
  const pad = base64.length % 4
  if (pad) {
    base64 += '='.repeat(4 - pad)
  }

  const binaryString = atob(base64)
  const bytes = Uint8Array.from(binaryString, char => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function AskUpdateContent () {
  const [version, setVersion] = useState<string>('n/a')
  const [availableVersion, setAvailableVersion] = useState<string>('n/a')
  const [changelog, setChangelog] = useState<string>('No changelog provided')
  const [loading, setLoading] = useState<boolean>(false)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  useEffect(() => {
    ;(async () => {
      setVersion(await app.getVersion())
      setAvailableVersion(searchParams.get('version') ?? 'n/a')
      setChangelog(decodeBase64UrlUtf8(searchParams.get('changelog') ?? ''))

      const window = getCurrentWindow()
      window.show()
      window.setFocus()
    })()
  }, [])

  if (loading)
    return (
      <UpdaterShell title='Checking' subtitle='Asking the server about skipping'>
        <div className='updater-spinner'>
          <FontAwesomeIcon icon={faCircleNotch} spin className='text-(--accent)' />
          <span>Just a moment</span>
        </div>
      </UpdaterShell>
    )

  return (
    <UpdaterShell
      title={`Version ${availableVersion} is ready`}
      subtitle={`You're on ${version}. Update now or see if you can skip this one.`}
    >
      <div className='updater-actions'>
        <button
          className='button btn-primary updater-primary'
          onClick={() => navigate('/updater/updating')}
        >
          <FontAwesomeIcon icon={faDownload} />
          Update
        </button>
        <button
          className='button updater-secondary'
          onClick={async () => {
            await message(changelog, {
              title: 'Changelog for ' + availableVersion,
              kind: 'info'
            })
          }}
        >
          <FontAwesomeIcon icon={faFileLines} />
          Changelog
        </button>
        <button
          className='button updater-secondary'
          onClick={async () => {
            setLoading(true)
            const response = await fetch(
              'https://games.lncvrt.xyz/api/launcher/can-skip-update',
              {
                headers: {
                  Requester: 'LncvrtGamesLauncherClient',
                  ClientVersion: await app.getVersion(),
                  ClientPlatform: platform() + '-' + arch()
                }
              }
            )

            const signature = response.headers.get('x-signature') ?? ''
            const data = await response.text()
            if (
              response.status == 200 &&
              (await verifySignature(data, signature))
            ) {
              if (data == 'yes') {
                navigate('/updater/launching')
                await invoke('updater_skip_update')
              } else {
                setLoading(false)
                await message(
                  'This version of the launcher is too old to skip updates. You must update to continue.',
                  {
                    title: 'Unable to skip update',
                    kind: 'error'
                  }
                )
              }
            } else {
              setLoading(false)
              await message('Failed to check if skip is permitted', {
                title:
                  'There was an issue while checking if the client can skip updating',
                kind: 'error'
              })
            }
          }}
        >
          Skip
          <FontAwesomeIcon icon={faArrowRight} />
        </button>
      </div>
    </UpdaterShell>
  )
}

export default function AskPage () {
  return (
    <Suspense
      fallback={
        <UpdaterShell title='Loading'>
          <div className='updater-spinner'>
            <FontAwesomeIcon icon={faCircleNotch} spin className='text-(--accent)' />
          </div>
        </UpdaterShell>
      }
    >
      <AskUpdateContent />
    </Suspense>
  )
}
