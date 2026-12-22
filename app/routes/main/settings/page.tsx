'use client'

import PageHeading from '../../../components/PageHeading'
import Dropdown from '../../../components/Dropdown'
import { SettingsSection, SettingRow, Switch } from '../../../components/SettingsUI'
import { useEffect, useState } from 'react'
import { useGlobal } from '../../../providers/GlobalProvider'
import { copyToClipboard } from '../../../lib/clipboard'
import { API_BASE, fetchSignedJson } from '../../../lib/api'
import type { ServerVersionsResponse } from '../../../types/ServerVersionsResponse'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowsRotate,
  faBroom,
  faCheck,
  faCopy,
  faFolderOpen,
  faGear,
  faHardDrive,
  faPalette,
  faRotateRight,
  faTerminal,
  faTrash,
  faTriangleExclamation,
  faWrench
} from '@fortawesome/free-solid-svg-icons'
import { platform } from '@tauri-apps/plugin-os'
import { confirm, message, open } from '@tauri-apps/plugin-dialog'
import { invoke } from '@tauri-apps/api/core'
import { WebviewWindow } from '@tauri-apps/api/webviewWindow'
import { exit, relaunch } from '@tauri-apps/plugin-process'
import { BaseDirectory, exists, readDir, remove } from '@tauri-apps/plugin-fs'
import { openPath } from '@tauri-apps/plugin-opener'
import { appLocalDataDir } from '@tauri-apps/api/path'
import { getCurrentWindow } from '@tauri-apps/api/window'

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

  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1000)
    return () => clearTimeout(t)
  }, [copied])

  const dataPrefix = customDataLocation ? customDataLocation + '/' : ''
  const dataBaseDir = customDataLocation ? undefined : BaseDirectory.AppLocalData
  const downloadsBusy = downloadProgress.length > 0

  const moveData = async (destination: string) => {
    try {
      const confirmation = await confirm(
        destination
          ? `Data will be moved to the directory "${destination}". The launcher will restart when completed and will not be visible until the restart.`
          : 'Data will be moved back to the original location. The launcher will restart when completed and will not be visible until the restart.',
        { title: 'Moving data', kind: 'warning' }
      )
      if (!confirmation) return

      const window = getCurrentWindow()
      await window.hide()
      await invoke('move_game_data', { destination })
      await settings?.set('customDataLocation', destination)
      await relaunch()
    } catch {
      await exit(1)
    }
  }

  const toggleCustomLocation = async () => {
    if (customDataLocation) {
      await moveData('')
      return
    }
    const selected = await open({
      directory: true,
      title: 'Select data location'
    })
    if (!selected || typeof selected !== 'string') return
    await moveData(selected)
  }

  const removeFolder = async (name: string) => {
    if (await exists(dataPrefix + name, { baseDir: dataBaseDir }))
      await remove(dataPrefix + name, { baseDir: dataBaseDir, recursive: true })
  }

  return (
    <div className='mx-4 mt-4'>
      <div className='page-header'>
        <PageHeading icon={faGear}>Settings</PageHeading>
        <button
          className='button btntheme1 flex items-center gap-2'
          onClick={async () => {
            await copyToClipboard(`v${version}`)
            setCopied(true)
          }}
          title='Copy the current launcher version.'
        >
          <FontAwesomeIcon icon={copied ? faCheck : faCopy} />
          v{version}
        </button>
      </div>

      <div className='settings-grid page-scroll'>
        <SettingsSection
          icon={faPalette}
          title='Appearance'
          description='How the launcher looks.'
        >
          <SettingRow
            icon={faPalette}
            label='Theme'
            description='Changes the accent color across the launcher.'
            control={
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
            }
          />
        </SettingsSection>

        <SettingsSection
          icon={faHardDrive}
          title='Storage'
          description='Where games and downloads are kept.'
        >
          <SettingRow
            icon={faHardDrive}
            label='Custom data location'
            description={customDataLocation || 'Stored in the default app folder'}
            title='Move game data to a custom storage location, like a different disk.'
            control={
              <Switch
                label='Use custom data location'
                checked={!!customDataLocation}
                disabled={downloadsBusy}
                onChange={toggleCustomLocation}
              />
            }
          />
          <SettingRow
            icon={faFolderOpen}
            label='Open app data folder'
            description='Browse the launcher files on disk.'
            control={
              <button
                className='button btntheme1'
                onClick={async () => await openPath(await appLocalDataDir())}
              >
                Open
              </button>
            }
          />
          {customDataLocation && (
            <SettingRow
              icon={faFolderOpen}
              label='Open custom data folder'
              description={customDataLocation}
              control={
                <button
                  className='button btntheme1'
                  onClick={async () => await openPath(customDataLocation)}
                >
                  Open
                </button>
              }
            />
          )}
          <SettingRow
            icon={faBroom}
            label='Clear download cache'
            description={
              downloadsBusy
                ? 'Finish or cancel your downloads first.'
                : 'Removes partial downloads. They will start over next time.'
            }
            control={
              <button
                className='button btntheme1'
                disabled={downloadsBusy}
                onClick={() => removeFolder('downloads')}
              >
                Clear
              </button>
            }
          />
        </SettingsSection>

        {platform() == 'linux' && (
          <SettingsSection
            icon={faTerminal}
            title='Compatibility'
            description='Options for running games on Linux.'
          >
            <SettingRow
              icon={faTerminal}
              label='Use Wine when needed'
              description='Runs versions that need Windows through Wine.'
              control={
                <Switch
                  label='Use Wine when needed'
                  checked={linuxUseWine}
                  onChange={async () => {
                    await settings?.set('linuxUseWine', !linuxUseWine)
                  }}
                />
              }
            />
            {linuxUseWine && (
              <SettingRow
                label='Wine command'
                description='Use %path% where the game path goes.'
                control={
                  <input
                    type='text'
                    value={linuxWineCommand}
                    onChange={async e =>
                      await settings?.set('linuxWineCommand', e.target.value)
                    }
                    className='input-field w-56'
                  />
                }
              />
            )}
          </SettingsSection>
        )}

        <SettingsSection
          icon={faWrench}
          title='Maintenance'
          description='Keep your library and the launcher in shape.'
        >
          <SettingRow
            icon={faArrowsRotate}
            label='Refresh version list'
            description='Adds versions released while the launcher was open.'
            control={
              <button
                className='button btntheme1'
                onClick={async () => {
                  const manifest = await fetchSignedJson<ServerVersionsResponse>(
                    API_BASE + '/launcher/versions',
                    { Authorization: accountSession ?? '' }
                  )
                  if (manifest) {
                    setServerVersionList(manifest)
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
                }}
              >
                Refresh
              </button>
            }
          />
          <SettingRow
            icon={faTrash}
            label='Remove unavailable games'
            description='Deletes installed games that are no longer on the server.'
            control={
              <button
                className='button btntheme1'
                onClick={async () => {
                  const items = await readDir(
                    dataPrefix + 'game',
                    { baseDir: dataBaseDir }
                  )

                  const removed: string[] = []
                  for (const item of items) {
                    if (item.isFile || item.isSymlink) continue
                    if (!Object.keys(versionsList).includes(item.name)) {
                      removed.push(item.name)
                      await remove(dataPrefix + 'game/' + item.name, {
                        baseDir: dataBaseDir,
                        recursive: true
                      })
                    }
                  }

                  await message(
                    'Removed the following game items: ' +
                      (removed.length == 0 ? '(none)' : removed.join(', ')),
                    { title: 'Sucessfully cleaned games folder', kind: 'info' }
                  )
                }}
              >
                Clean up
              </button>
            }
          />
          <SettingRow
            icon={faRotateRight}
            label='Restart launcher'
            description='Helps when the launcher is misbehaving.'
            control={
              <button
                className='button btntheme1'
                onClick={async () => await relaunch()}
              >
                Restart
              </button>
            }
          />
        </SettingsSection>

        <SettingsSection
          icon={faTriangleExclamation}
          title='Danger zone'
          description='These actions cannot be undone.'
          danger
        >
          <SettingRow
            icon={faTriangleExclamation}
            label='Reset launcher'
            description='Deletes games, downloads, settings and your account login.'
            control={
              <button
                className='button btn-danger flex items-center gap-2'
                onClick={async () => {
                  const ok = await confirm(
                    'This deletes all installed games and downloads, resets your settings and logs you out. This cannot be undone.',
                    { title: 'Reset launcher?', kind: 'warning' }
                  )
                  if (!ok) return

                  await removeFolder('game')
                  await removeFolder('downloads')
                  await settings?.clear()
                  await versions?.clear()
                  await account?.clear()
                  await relaunch()
                }}
              >
                <FontAwesomeIcon icon={faRotateRight} />
                Reset
              </button>
            }
          />
        </SettingsSection>
      </div>
    </div>
  )
}
