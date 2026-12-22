import { useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { app } from '@tauri-apps/api'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { WebviewWindow } from '@tauri-apps/api/webviewWindow'
import { platform } from '@tauri-apps/plugin-os'
import {
  isPermissionGranted,
  requestPermission
} from '@tauri-apps/plugin-notification'
import { load, type Store } from '@tauri-apps/plugin-store'
import { message } from '@tauri-apps/plugin-dialog'
import { exit } from '@tauri-apps/plugin-process'
import semver from 'semver'
import { API_BASE, fetchSignedJson } from '../lib/api'
import {
  migrateLegacyConfig,
  relocateLegacyVersionsFile
} from '../lib/legacyConfig'
import type { ServerVersionsResponse } from '../types/ServerVersionsResponse'

export type StartupState = {
  loading: boolean
  version: string | null
  platformName: string | null
  settings: Store | null
  versions: Store | null
  account: Store | null
  serverVersionList: ServerVersionsResponse | null
  setServerVersionList: Dispatch<SetStateAction<ServerVersionsResponse | null>>
}

export const useStartup = (): StartupState => {
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState<string | null>(null)
  const [platformName, setPlatformName] = useState<string | null>(null)
  const [settings, setSettings] = useState<Store | null>(null)
  const [versions, setVersions] = useState<Store | null>(null)
  const [account, setAccount] = useState<Store | null>(null)
  const [serverVersionList, setServerVersionList] =
    useState<ServerVersionsResponse | null>(null)

  useEffect(() => {
    ;(async () => {
      const os = platform()
      const client = await app.getVersion()
      setPlatformName(os)
      setVersion(client)

      if (os == 'windows') await relocateLegacyVersionsFile()

      const settingsLocal = await load('settings.json', {
        autoSave: true,
        defaults: {
          version: client,
          sidebarShowGames: true,
          linuxUseWine: false,
          linuxWineCommand: 'wine %path%',
          theme: 'dark',
          customDataLocation: '',
          developerMode: false
        }
      })
      const versionsLocal = await load('versions.json', {
        autoSave: true,
        defaults: { version: client, list: {}, mods: {}, launches: {} }
      })
      const accountLocal = await load('account.json', {
        autoSave: true,
        defaults: {
          version: client,
          session: null,
          id: null,
          name: null,
          admin: false
        }
      })

      const cfgVer = (await settingsLocal.get<string>('version')) ?? client
      const versVer = (await versionsLocal.get<string>('version')) ?? client
      if (semver.gt(cfgVer, client) || semver.gt(versVer, client)) {
        exit(1)
        return
      }

      await settingsLocal.set('version', client)
      await versionsLocal.set('version', client)
      await accountLocal.set('version', client)

      await migrateLegacyConfig(settingsLocal)

      setSettings(settingsLocal)
      setVersions(versionsLocal)
      setAccount(accountLocal)

      const manifest = await fetchSignedJson<ServerVersionsResponse>(
        API_BASE + '/launcher/versions',
        { Authorization: (await accountLocal.get<string>('session')) ?? '' }
      )
      if (!manifest) {
        await message(
          'Failed to get version manifest, please try again later.',
          {
            title: 'Error fetching launcher manifest',
            kind: 'error'
          }
        )
        await exit(1)
        return
      }
      setServerVersionList(manifest)

      if (!(await isPermissionGranted())) await requestPermission()

      setLoading(false)

      const updaterWindow = await WebviewWindow.getByLabel('updater')
      await updaterWindow?.hide()
      const window = getCurrentWindow()
      window.show()
      window.setFocus()
      await updaterWindow?.destroy()
    })()
  }, [])

  return {
    loading,
    version,
    platformName,
    settings,
    versions,
    account,
    serverVersionList,
    setServerVersionList
  }
}
