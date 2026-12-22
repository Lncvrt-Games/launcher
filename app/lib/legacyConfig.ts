import {
  BaseDirectory,
  copyFile,
  exists,
  readTextFile,
  remove
} from '@tauri-apps/plugin-fs'
import type { Store } from '@tauri-apps/plugin-store'

const legacyOptions = { baseDir: BaseDirectory.AppLocalData }

const LEGACY_THEMES: Record<number, string> = {
  1: 'red',
  2: 'blue',
  3: 'purple'
}

export const relocateLegacyVersionsFile = async () => {
  if (!(await exists('versions.json', legacyOptions))) return

  if (await exists('versions.json', { baseDir: BaseDirectory.AppConfig }))
    await remove('versions.json', { baseDir: BaseDirectory.AppConfig })

  await copyFile('versions.json', 'versions.json', {
    fromPathBaseDir: BaseDirectory.AppLocalData,
    toPathBaseDir: BaseDirectory.AppConfig
  })
  await remove('versions.json', legacyOptions)
}

export const migrateLegacyConfig = async (settings: Store) => {
  if (!(await exists('config.json', legacyOptions))) return

  const raw = JSON.parse(await readTextFile('config.json', legacyOptions))
  const legacy = raw.settings

  if (legacy) {
    if (legacy.alwaysShowGamesInSidebar)
      await settings.set('sidebarShowGames', true)
    if (legacy.useWineOnUnixWhenNeeded) await settings.set('linuxUseWine', true)
    if (legacy.wineOnUnixCommand)
      await settings.set('linuxWineCommand', String(legacy.wineOnUnixCommand))
    if (legacy.theme)
      await settings.set('theme', LEGACY_THEMES[Number(legacy.theme)] ?? 'dark')
  }

  await remove('config.json', legacyOptions)
}
