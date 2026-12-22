import { useEffect, useState } from 'react'
import type { Store } from '@tauri-apps/plugin-store'

export type StoreState = {
  sidebarShowGames: boolean
  linuxUseWine: boolean
  linuxWineCommand: string
  theme: string
  customDataLocation: string
  developerMode: boolean
  versionsList: Record<string, number>
  modsList: Record<string, Record<string, number>>
  launchesList: Record<string, Record<string, number>>
  accountSession: string | null
  accountId: string | null
  accountName: string | null
  accountAdmin: boolean
}

const watch = <T>(
  store: Store,
  key: string,
  apply: (value: T | undefined) => void
) => {
  store.get<T>(key).then(apply)
  return store.onKeyChange<T>(key, apply)
}

const ALL_THEMES = ['dark-theme', 'red-theme', 'blue-theme', 'purple-theme']

export const useStoreState = (
  settings: Store | null,
  versions: Store | null,
  account: Store | null
): StoreState => {
  const [sidebarShowGames, setSidebarShowGames] = useState(false)
  const [linuxUseWine, setLinuxUseWine] = useState(false)
  const [linuxWineCommand, setLinuxWineCommand] = useState('wine %path%')
  const [theme, setTheme] = useState('dark')
  const [customDataLocation, setCustomDataLocation] = useState('')
  const [developerMode, setDeveloperMode] = useState(false)
  const [versionsList, setVersionsList] = useState<Record<string, number>>({})
  const [modsList, setModsList] = useState<
    Record<string, Record<string, number>>
  >({})
  const [launchesList, setLaunchesList] = useState<
    Record<string, Record<string, number>>
  >({})
  const [accountSession, setAccountSession] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [accountName, setAccountName] = useState<string | null>(null)
  const [accountAdmin, setAccountAdmin] = useState(false)

  useEffect(() => {
    if (!settings || !versions || !account) return

    const subscriptions = [
      watch<string>(settings, 'theme', v => setTheme(v ?? 'dark')),
      watch<boolean>(settings, 'sidebarShowGames', v =>
        setSidebarShowGames(v ?? true)
      ),
      watch<boolean>(settings, 'linuxUseWine', v =>
        setLinuxUseWine(v ?? false)
      ),
      watch<string>(settings, 'linuxWineCommand', v =>
        setLinuxWineCommand(v ?? 'wine %path%')
      ),
      watch<string>(settings, 'customDataLocation', v =>
        setCustomDataLocation(v ?? '')
      ),
      watch<boolean>(settings, 'developerMode', v =>
        setDeveloperMode(v ?? false)
      ),
      watch<Record<string, number>>(versions, 'list', v =>
        setVersionsList(v ?? {})
      ),
      watch<Record<string, Record<string, number>>>(versions, 'mods', v =>
        setModsList(v ?? {})
      ),
      watch<Record<string, Record<string, number>>>(versions, 'launches', v =>
        setLaunchesList(v ?? {})
      ),
      watch<string | null>(account, 'session', v =>
        setAccountSession(v ?? null)
      ),
      watch<string | null>(account, 'id', v => setAccountId(v ?? null)),
      watch<string | null>(account, 'name', v => setAccountName(v ?? null)),
      watch<boolean>(account, 'admin', v => setAccountAdmin(v ?? false))
    ]

    return () => {
      subscriptions.forEach(s => s.then(unlisten => unlisten()))
    }
  }, [settings, versions, account])

  useEffect(() => {
    const root = document.documentElement
    const body = document.body
    root.classList.remove(...ALL_THEMES)
    body.classList.remove(...ALL_THEMES)
    root.classList.add(`${theme}-theme`)
    body.classList.add(`${theme}-theme`)
  }, [theme])

  return {
    sidebarShowGames,
    linuxUseWine,
    linuxWineCommand,
    theme,
    customDataLocation,
    developerMode,
    versionsList,
    modsList,
    launchesList,
    accountSession,
    accountId,
    accountName,
    accountAdmin
  }
}
