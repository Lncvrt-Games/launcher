'use client'

import { Setting } from '../../../components/Setting'
import { useGlobal } from '../../../providers/GlobalProvider'
import { copyToClipboard } from '../../../lib/clipboard'
import { arch, platform } from '@tauri-apps/plugin-os'
import { confirm, message, open } from '@tauri-apps/plugin-dialog'
import { invoke } from '@tauri-apps/api/core'
import Dropdown from '../../../components/Dropdown'
import { WebviewWindow } from '@tauri-apps/api/webviewWindow'
import { exit, relaunch } from '@tauri-apps/plugin-process'
import { BaseDirectory, exists, readDir, remove } from '@tauri-apps/plugin-fs'
import { openPath } from '@tauri-apps/plugin-opener'
import { appLocalDataDir } from '@tauri-apps/api/path'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { app } from '@tauri-apps/api'
import { verifySignature } from '../../../lib/util'

export default function SettingsPage () {
  const {
    settings,
    versions,
    account,
    version,
    versionsList,
    linuxUseWine,
    linuxWineCommand,
    theme,
    customDataLocation,
    downloadProgress,
    accountSession,
    accountId,
    accountName,
    setServerVersionList
  } = useGlobal()

  return (
    <>
      <p className='text-3xl ml-4 mt-4'>Settings</p>
      <div className='flex flex-row p-4 gap-4'>
        <div className='bg-(--col1) border border-(--col3) rounded-lg p-4 w-fit h-fit'>
          <Setting
            label='Use wine if needed'
            value={linuxUseWine}
            onChange={async () => {
              await settings?.set('linuxUseWine', !linuxUseWine)
            }}
            className={platform() == 'linux' ? '' : 'hidden'}
          />
          {platform() == 'linux' && linuxUseWine && (
            <>
              <p>Wine Command:</p>
              <input
                type='text'
                value={linuxWineCommand}
                onChange={async e =>
                  await settings?.set('linuxWineCommand', e.target.value)
                }
                className='input-field my-1'
              ></input>
            </>
          )}
          <Setting
            label='Use custom data location'
            value={!!customDataLocation}
            disabled={downloadProgress.length > 0}
            onChange={async () => {
              if (customDataLocation) {
                try {
                  const confirmation = await confirm(
                    'Data will be moved back to the original location. The launcher will restart when completed and will not be visible until the restart.',
                    { title: 'Moving data', kind: 'warning' }
                  )
                  if (!confirmation) return

                  const window = getCurrentWindow()
                  await window.hide()
                  await invoke('move_game_data', { destination: '' })
                  await settings?.set('customDataLocation', '')
                  await relaunch()
                } catch {
                  await exit(1)
                }
              } else {
                const selected = await open({
                  directory: true,
                  title: 'Select data location'
                })
                if (!selected || typeof selected !== 'string') return
                try {
                  const confirmation = await confirm(
                    `Data will be moved to the directory "${selected}". The launcher will restart when completed and will not be visible until the restart.`,
                    { title: 'Moving data', kind: 'warning' }
                  )
                  if (!confirmation) return

                  const window = getCurrentWindow()
                  await window.hide()
                  await invoke('move_game_data', { destination: selected })
                  await settings?.set('customDataLocation', selected)
                  await relaunch()
                } catch {
                  await exit(1)
                  await exit(1)
                }
              }
            }}
            title='Move game data to a custom storage location, like a different disk.'
          />
          {customDataLocation && (
            <p className='text-sm opacity-50 ml-6 -mt-1 mb-2'>
              {customDataLocation}
            </p>
          )}
          <div className='flex flex-row gap-2 items-center'>
            <p
              title='The theme you want the launcher to use.'
              className='text-lg'
            >
              Theme:
            </p>
            <Dropdown
              value={theme}
              options={[
                { label: 'Dark', value: 'dark' },
                { label: 'Red', value: 'red' },
                { label: 'Blue', value: 'blue' },
                { label: 'Purple', value: 'purple' }
              ]}
              onChange={async val => {
                await settings?.set('theme', val)

                if (await WebviewWindow.getByLabel('berrydashchatroom')) {
                  await invoke('navigate_window', {
                    label: 'berrydashchatroom',
                    url: `https://games.lncvrt.xyz/game/berry-dash/chatroom?launcher=${version}&theme=${val}&accountToken=${accountSession}&accountId=${accountId}&accountName=${accountName}`
                  })
                }
                if (await WebviewWindow.getByLabel('berrydashleaderboards')) {
                  await invoke('navigate_window', {
                    label: 'berrydashleaderboards',
                    url: `https://games.lncvrt.xyz/game/berry-dash/leaderboards?launcher=${version}&theme=${val}`
                  })
                }
                if (await WebviewWindow.getByLabel('georayschatroom')) {
                  await invoke('navigate_window', {
                    label: 'georayschatroom',
                    url: `https://games.lncvrt.xyz/game/geometry-rays/chatroom?launcher=${version}&theme=${val}`
                  })
                }
              }}
            />
          </div>
        </div>
        <div className='bg-(--col1) border border-(--col3) rounded-lg p-4 w-fit h-fit flex flex-col gap-2'>
          <button
            className='button btntheme1'
            title='Restarts the launcher. This may help if the launcher is having issues.'
            onClick={async () => await relaunch()}
          >
            Restart launcher
          </button>
          <button
            className='button btntheme1'
            title='Completely reset the launcher, delete games, logout of account & reset settings.'
            onClick={async () => {
              if (
                await exists(
                  (customDataLocation ? customDataLocation + '/' : '') + 'game',
                  {
                    baseDir: customDataLocation
                      ? undefined
                      : BaseDirectory.AppLocalData
                  }
                )
              )
                await remove(
                  (customDataLocation ? customDataLocation + '/' : '') + 'game',
                  {
                    baseDir: customDataLocation
                      ? undefined
                      : BaseDirectory.AppLocalData,
                    recursive: true
                  }
                )

              if (
                await exists(
                  (customDataLocation ? customDataLocation + '/' : '') +
                    'downloads',
                  {
                    baseDir: customDataLocation
                      ? undefined
                      : BaseDirectory.AppLocalData
                  }
                )
              )
                await remove(
                  (customDataLocation ? customDataLocation + '/' : '') +
                    'downloads',
                  {
                    baseDir: customDataLocation
                      ? undefined
                      : BaseDirectory.AppLocalData,
                    recursive: true
                  }
                )

              await settings?.clear()
              await versions?.clear()
              await account?.clear()
              await relaunch()
            }}
          >
            Reset launcher
          </button>
          <button
            className='button btntheme1'
            title='If you pause or cancel a download, it will be removed here.'
            onClick={async () => {
              if (
                await exists(
                  (customDataLocation ? customDataLocation + '/' : '') +
                    'downloads',
                  {
                    baseDir: customDataLocation
                      ? undefined
                      : BaseDirectory.AppLocalData
                  }
                )
              )
                await remove(
                  (customDataLocation ? customDataLocation + '/' : '') +
                    'downloads',
                  {
                    baseDir: customDataLocation
                      ? undefined
                      : BaseDirectory.AppLocalData,
                    recursive: true
                  }
                )
            }}
          >
            Delete download cache
          </button>
          <button
            className='button btntheme1'
            title='If you had a game that was downloaded before it was taken down after you downloaded it, it will get removed here.'
            onClick={async () => {
              const items = await readDir(
                (customDataLocation ? customDataLocation + '/' : '') + 'game',
                {
                  baseDir: customDataLocation
                    ? undefined
                    : BaseDirectory.AppLocalData
                }
              )

              const removed: string[] = []
              for (const item of items) {
                if (item.isFile || item.isSymlink) continue
                if (
                  !Object.entries(versionsList).find(v => v[0] == item.name)
                ) {
                  removed.push(item.name)
                  await remove(
                    (customDataLocation ? customDataLocation + '/' : '') +
                      'game/' +
                      item.name,
                    {
                      baseDir: customDataLocation
                        ? undefined
                        : BaseDirectory.AppLocalData,
                      recursive: true
                    }
                  )
                }
              }

              await message(
                'Removed the following game items: ' +
                  (removed.length == 0 ? '(none)' : removed.join(', ')),
                { title: 'Sucessfully cleaned games folder', kind: 'info' }
              )
            }}
          >
            Delete invalid/unavailable games
          </button>
          <button
            className='button btntheme1'
            title="If a new game version was added while the launcher was open, you can refresh it so it get's added here."
            onClick={async () => {
              try {
                const response = await fetch(
                  'https://games.lncvrt.xyz/api/launcher/versions',
                  {
                    headers: {
                      Requester: 'LncvrtGamesLauncherClient',
                      ClientVersion: await app.getVersion(),
                      ClientPlatform: platform() + '-' + arch(),
                      Authorization: accountSession ?? ''
                    }
                  }
                )

                const signature = response.headers.get('x-signature') ?? ''
                const data = await response.json()
                if (
                  response.status == 200 &&
                  (await verifySignature(JSON.stringify(data), signature))
                ) {
                  setServerVersionList(data)
                  await message('The version manifest is now updated!', {
                    title: 'Version manifest refreshed',
                    kind: 'info'
                  })
                } else {
                  await message(
                    'Failed to get version manifest, please try again later.',
                    { title: 'Error fetching launcher manifest', kind: 'error' }
                  )
                }
              } catch {
                await message(
                  'Failed to get version manifest, please try again later.',
                  { title: 'Error fetching launcher manifest', kind: 'error' }
                )
              }
            }}
          >
            Refresh version manifest
          </button>
          <button
            className='button btntheme1'
            title='This will open the directory with the app data.'
            onClick={async () => await openPath(await appLocalDataDir())}
          >
            Open app data folder
          </button>
          {customDataLocation && (
            <button
              className='button btntheme1'
              title='This will open the directory with the custom app data.'
              onClick={async () => await openPath(customDataLocation)}
            >
              Open custom app data folder
            </button>
          )}
          <p className='text-center'>Hover buttons for descriptions</p>
        </div>
      </div>
      <p
        className='fixed bottom-1.5 right-1.5 rounded-md cursor-pointer px-1 border z-100 transition-colors btntheme1'
        onClick={async () => await copyToClipboard(`v${version}`)}
        title='The current launcher version.'
      >
        v{version}
      </p>
    </>
  )
}
